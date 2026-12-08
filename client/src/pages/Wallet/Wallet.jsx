import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecoilState } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { axiosFetch } from "../../utils";
import { FetchCurrentUser } from "../../utils/authService";
import "./Wallet.scss";

const KeyStore="PouncersPayoutKey";
const LedgerSize=100;
const TxnLabels={milestone_release:"Milestone release",clearing:"Clearing",payout:"Payout",refund:"Refund",escrow_funding:"Escrow funding"};
const PayoutTones={requested:"",approved:"Info",paid:"Success",rejected:"Danger"};
const MoneyFmt=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"});
const Money=(Val)=>MoneyFmt.format(Number(Val)||0);
const DateFmt=(Val)=>Val?new Date(Val).toLocaleDateString("en-US",{year:"numeric",month:"short",day:"numeric"}):"—";
const Titleize=(Val)=>String(Val||"").replace(/_/g," ").replace(/^\w/,(C)=>C.toUpperCase());
const NewKey=()=>{
  try{
    const Key=window.crypto?.randomUUID?window.crypto.randomUUID():`${Date.now().toString(36)}-${Math.random().toString(36).slice(2,12)}-${Math.random().toString(36).slice(2,12)}`;
    sessionStorage.setItem(KeyStore,Key);
    return Key;
  }catch{
    return `${Date.now()}-${Math.random().toString(36).slice(2,14)}`;
  }
};
const LoadKey=()=>{
  try{
    return sessionStorage.getItem(KeyStore)||NewKey();
  }catch{
    return NewKey();
  }
};
const ErrText=(Err,Fallback)=>Err?.CleanMessage||Err?.response?.data?.Error||Err?.message||Fallback;

const SkeletonRows=({Cols,Rows=4})=>(
  <tbody>
    {Array.from({length:Rows},(_,R)=>(
      <tr key={R}>{Array.from({length:Cols},(_,C)=><td key={C}><span className="Skeleton WalletSkel" /></td>)}</tr>
    ))}
  </tbody>
);

const Wallet=()=>{
  const [User,SetUser]=useRecoilState(userState);
  const QueryClient=useQueryClient();
  const IsPouncer=Boolean(User?.IsPouncer);
  const [AmountText,SetAmountText]=useState("");
  const [DestRef,SetDestRef]=useState("");
  const [FieldErrs,SetFieldErrs]=useState({});
  const [ApiErr,SetApiErr]=useState("");
  const [IdemKey,SetIdemKey]=useState(LoadKey);
  const [TxnType,SetTxnType]=useState("");

  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);

  const Overview=useQuery({
    queryKey:["wallet-overview"],
    queryFn:async()=>(await axiosFetch.get("/engagements/wallet/overview")).data
  });
  const Ledger=useQuery({
    queryKey:["wallet-ledger",TxnType],
    queryFn:async()=>(await axiosFetch.get("/engagements/wallet/ledger",{params:{...(TxnType?{TxnType}:{}),Page:1,PageSize:LedgerSize}})).data,
    enabled:IsPouncer,
    keepPreviousData:true
  });
  const Earnings=useQuery({
    queryKey:["wallet-ledger","milestone_release"],
    queryFn:async()=>(await axiosFetch.get("/engagements/wallet/ledger",{params:{TxnType:"milestone_release",Page:1,PageSize:LedgerSize}})).data,
    enabled:IsPouncer
  });
  const Payouts=useQuery({
    queryKey:["wallet-payouts"],
    queryFn:async()=>(await axiosFetch.get("/engagements/wallet/payouts",{params:{Page:1,PageSize:50}})).data,
    enabled:IsPouncer
  });

  const WalletInfo=Overview.data?.Wallet||{};
  const Available=Number(WalletInfo.AvailableBalance??User?.AvailableBalance??0);
  const Pending=Number(WalletInfo.PendingBalance??0);
  const EarningRows=Earnings.data?.Entries||[];
  const Lifetime=useMemo(()=>EarningRows.filter((E)=>E.Direction==="credit").reduce((Sum,E)=>Sum+Number(E.Amount||0),0),[EarningRows]);
  const LedgerRows=Ledger.data?.Entries||[];
  const PayoutRows=Payouts.data?.Payouts||[];

  const PayoutMutation=useMutation({
    mutationFn:async({Amount,DestinationRef,Key})=>(await axiosFetch.post("/engagements/wallet/payout",{Amount,DestinationRef},{headers:{"Idempotency-Key":Key}})).data,
    onSuccess:async()=>{
      toast.success("Payout requested.");
      SetIdemKey(NewKey());
      SetAmountText("");
      SetApiErr("");
      QueryClient.invalidateQueries({queryKey:["wallet-overview"]});
      QueryClient.invalidateQueries({queryKey:["wallet-ledger"]});
      QueryClient.invalidateQueries({queryKey:["wallet-payouts"]});
      try{
        const Fresh=await FetchCurrentUser();
        if(Fresh)SetUser(Fresh);
      }catch(Err){
        SetApiErr(ErrText(Err,"Payout saved, but your profile could not be refreshed."));
      }
    },
    onError:(Err)=>{
      const Code=Err?.response?.status;
      if(Code&&Code>=400&&Code<500)SetIdemKey(NewKey());
      SetApiErr(ErrText(Err,"Payout request failed. Please try again."));
    }
  });

  const Validate=()=>{
    const Errs={};
    const Raw=AmountText.trim();
    const Amount=Number(Raw);
    if(!Raw)Errs.Amount="Enter an amount.";
    else if(!/^\d+(\.\d{1,2})?$/.test(Raw))Errs.Amount="Use a number with at most 2 decimals.";
    else if(!(Amount>0))Errs.Amount="Amount must be greater than $0.00.";
    else if(Amount>Available)Errs.Amount=`Amount cannot exceed your available ${Money(Available)}.`;
    const Ref=DestRef.trim();
    if(Ref.length<4||Ref.length>100)Errs.DestRef="Enter a payout account reference of 4-100 characters.";
    return {Errs,Amount,Ref};
  };

  const HandleSubmit=(Event)=>{
    Event.preventDefault();
    SetApiErr("");
    const {Errs,Amount,Ref}=Validate();
    SetFieldErrs(Errs);
    if(Object.keys(Errs).length)return;
    PayoutMutation.mutate({Amount,DestinationRef:Ref,Key:IdemKey});
  };

  const LifetimeNote=Earnings.isLoading?"":EarningRows.length>=LedgerSize?`Across your latest ${LedgerSize} milestone releases.`:"All milestone releases credited to you.";

  return(
    <div className="WalletPage">
      <header className="WalletHead">
        <h1>Wallet</h1>
        <p>Pouncers keep 95% of every labor milestone after the 5% trust fee, and 100% of approved compute, which passes through with no fee.</p>
      </header>

      {Overview.error&&<div className="Alert" role="alert">{ErrText(Overview.error,"Failed to load wallet balances.")}</div>}

      <section className="WalletStrip">
        <div className="Card WalletStat">
          <span className="StatLabel">Available Balance</span>
          {Overview.isLoading?<span className="Skeleton StatSkel" />:<strong className="StatValue">{Money(Available)}</strong>}
          <span className="StatNote">Cleared funds you can withdraw now.</span>
        </div>
        <div className="Card WalletStat">
          <span className="StatLabel">In Escrow / Pending Clearance</span>
          {Overview.isLoading?<span className="Skeleton StatSkel" />:<strong className="StatValue">{Money(Pending)}</strong>}
          <span className="StatNote">Released milestones still clearing. Funds held in escrow until then.</span>
        </div>
        <div className="Card WalletStat">
          <span className="StatLabel">Lifetime Net Earnings</span>
          {IsPouncer&&Earnings.isLoading?<span className="Skeleton StatSkel" />:<strong className="StatValue">{IsPouncer?Money(Lifetime):"—"}</strong>}
          <span className="StatNote">{IsPouncer?(Earnings.error?ErrText(Earnings.error,"Earnings unavailable."):LifetimeNote):"Available once your Pouncer profile is active."}</span>
        </div>
      </section>

      {IsPouncer?(
        <>
          <section className="Card WalletPayout">
            <h2>Request a payout</h2>
            <form onSubmit={HandleSubmit} noValidate className="PayoutForm">
              <div className="Field">
                <label htmlFor="PayoutAmount">Amount (USD)</label>
                <input id="PayoutAmount" className="Input" inputMode="decimal" placeholder="0.00" value={AmountText} aria-invalid={Boolean(FieldErrs.Amount)} onChange={(E)=>{SetAmountText(E.target.value);SetFieldErrs((P)=>({...P,Amount:""}));}} />
                {FieldErrs.Amount?<span className="Error">{FieldErrs.Amount}</span>:<span className="Hint">Up to {Money(Available)} available.</span>}
              </div>
              <div className="Field">
                <label htmlFor="PayoutDest">Payout account reference</label>
                <input id="PayoutDest" className="Input" maxLength={100} placeholder="Bank or payout account reference" value={DestRef} aria-invalid={Boolean(FieldErrs.DestRef)} onChange={(E)=>{SetDestRef(E.target.value);SetFieldErrs((P)=>({...P,DestRef:""}));}} />
                {FieldErrs.DestRef?<span className="Error">{FieldErrs.DestRef}</span>:<span className="Hint">Stored masked to the last 4 characters.</span>}
              </div>
              <button type="submit" className="BtnPrimary" disabled={PayoutMutation.isLoading||Overview.isLoading}>
                {PayoutMutation.isLoading?"Requesting...":"Request Payout"}
              </button>
            </form>
            {ApiErr&&<div className="Alert" role="alert">{ApiErr}</div>}
          </section>

          <section className="WalletSection">
            <div className="SectionHead">
              <h2>Ledger</h2>
              <select className="Select" value={TxnType} onChange={(E)=>SetTxnType(E.target.value)} aria-label="Filter by transaction type">
                <option value="">All transactions</option>
                {Object.entries(TxnLabels).map(([Val,Label])=><option key={Val} value={Val}>{Label}</option>)}
              </select>
            </div>
            {Ledger.error?(
              <div className="Alert" role="alert">{ErrText(Ledger.error,"Failed to load ledger.")}</div>
            ):!Ledger.isLoading&&LedgerRows.length===0?(
              <div className="EmptyState"><h3>No ledger entries yet</h3><p>Milestone releases, trust fees, compute credits and payouts will appear here.</p></div>
            ):(
              <div className="TableWrap">
                <table className="Table">
                  <thead><tr><th>Date</th><th>Type</th><th>Description</th><th>Bucket</th><th className="Num">Amount</th></tr></thead>
                  {Ledger.isLoading?<SkeletonRows Cols={5} />:(
                    <tbody>
                      {LedgerRows.map((E)=>(
                        <tr key={E.EntryId}>
                          <td>{DateFmt(E.PostedAt)}</td>
                          <td>{TxnLabels[E.TxnType]||Titleize(E.TxnType)}</td>
                          <td className="Muted">{E.Description||(E.EngagementId?`Engagement #${E.EngagementId}${E.MilestoneNo?`, milestone ${E.MilestoneNo}`:""}`:"—")}</td>
                          <td className="Muted">{Titleize(E.Bucket)}</td>
                          <td className={`Num ${E.Direction==="credit"?"Credit":"Debit"}`}>{E.Direction==="credit"?"+":"−"}{Money(E.Amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  )}
                </table>
              </div>
            )}
          </section>

          <section className="WalletSection">
            <div className="SectionHead"><h2>Payout requests</h2></div>
            {Payouts.error?(
              <div className="Alert" role="alert">{ErrText(Payouts.error,"Failed to load payout requests.")}</div>
            ):!Payouts.isLoading&&PayoutRows.length===0?(
              <div className="EmptyState"><h3>No payout requests yet</h3><p>Requests you submit above are tracked here until paid.</p></div>
            ):(
              <div className="TableWrap">
                <table className="Table">
                  <thead><tr><th>Payout</th><th>Account</th><th>Status</th><th>Requested</th><th>Paid</th><th className="Num">Amount</th></tr></thead>
                  {Payouts.isLoading?<SkeletonRows Cols={6} Rows={3} />:(
                    <tbody>
                      {PayoutRows.map((P)=>(
                        <tr key={P.PayoutId}>
                          <td className="Mono">#{P.PayoutId}</td>
                          <td className="Mono">{P.DestinationRefMasked||"—"}</td>
                          <td><span className={`Badge ${PayoutTones[P.Status]??""}`.trim()}>{Titleize(P.Status)}</span></td>
                          <td>{DateFmt(P.RequestedAt)}</td>
                          <td>{DateFmt(P.PaidAt)}</td>
                          <td className="Num">{Money(P.Amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  )}
                </table>
              </div>
            )}
          </section>
        </>
      ):(
        <div className="EmptyState"><h3>Payouts are for Pouncers</h3><p>Ledger history and payout requests appear once your Pouncer profile is active.</p></div>
      )}
    </div>
  );
};

export default Wallet;
