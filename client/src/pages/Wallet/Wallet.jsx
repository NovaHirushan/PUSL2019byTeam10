import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecoilState } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { Loader } from "../../components";
import { axiosFetch } from "../../utils";
import { FetchCurrentUser } from "../../utils/authService";

const Wallet=()=>{
  const [User,SetUser]=useRecoilState(userState);
  const QueryClient=useQueryClient();
  const [MethodId,SetMethodId]=useState("");
  const [AmountUsd,SetAmountUsd]=useState("50");

  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);

  const {isLoading,error,data}=useQuery({
    queryKey:["wallet-overview"],
    queryFn:async()=>{
      const Res=await axiosFetch.get("/engagements/wallet/overview");
      return Res.data;
    }
  });

  const PayoutMutation=useMutation({
    mutationFn:async(Payload)=>{
      const Res=await axiosFetch.post("/engagements/wallet/payout",Payload);
      return Res.data;
    },
    onSuccess:async()=>{
      toast.success("Payout request submitted!");
      QueryClient.invalidateQueries({queryKey:["wallet-overview"]});
      try{
        const Fresh=await FetchCurrentUser();
        if(Fresh)SetUser(Fresh);
      }catch{
        // Non-blocking sync
      }
    },
    onError:(Err)=>toast.error(Err.CleanMessage||"Payout request failed.")
  });

  if(isLoading){
    return<div style={{textAlign:"center",padding:"48px"}}><Loader size={40} /></div>;
  }

  if(error){
    return<div style={{maxWidth:"1000px",margin:"40px auto",padding:"0 20px"}}><p>{error.CleanMessage||"Failed to load wallet."}</p></div>;
  }

  const WalletInfo=data?.Wallet||{};
  const Methods=data?.Methods||[];
  const Payouts=data?.Payouts||[];
  const Ledger=data?.Ledger||[];

  const Available=Number(WalletInfo.AvailableBalanceUsd??User?.AvailableBalanceUsd??0);
  const Pending=Number(WalletInfo.PendingClearanceUsd??User?.PendingClearanceUsd??0);
  const Locked=Number(WalletInfo.EscrowLockedUsd??User?.EscrowLockedUsd??0);

  const HandlePayoutSubmit=(Event)=>{
    Event.preventDefault();
    const SelectedMethodId=Number(MethodId||Methods[0]?.MethodId);
    const Amount=Number(AmountUsd);
    if(!SelectedMethodId){
      toast.error("Select or enter a valid Payout Method ID.");
      return;
    }
    if(Amount<20||Amount>Available){
      toast.error(`Payout must be between $20.00 and your available $${Available.toFixed(2)}.`);
      return;
    }
    PayoutMutation.mutate({MethodId:SelectedMethodId,AmountUsd:Amount});
  };

  return(
    <div style={{maxWidth:"1100px",margin:"32px auto",padding:"0 20px",display:"flex",flexDirection:"column",gap:"24px"}}>
      <h1 style={{margin:0}}>Wallet &amp; Double-Entry Ledger</h1>

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(240px, 1fr))",gap:"16px"}}>
        <div style={{padding:"20px",borderRadius:"10px",background:"#ecfdf5",border:"1px solid #a7f3d0"}}>
          <span style={{fontSize:"13px",color:"#047857",fontWeight:600}}>Available to Withdraw</span>
          <h2 style={{margin:"6px 0 0",color:"#065f46"}}>${Available.toFixed(2)} USD</h2>
        </div>
        <div style={{padding:"20px",borderRadius:"10px",background:"#f8fafc",border:"1px solid #e2e8f0"}}>
          <span style={{fontSize:"13px",color:"#64748b",fontWeight:600}}>Pending Clearance</span>
          <h2 style={{margin:"6px 0 0"}}>${Pending.toFixed(2)} USD</h2>
        </div>
        <div style={{padding:"20px",borderRadius:"10px",background:"#f8fafc",border:"1px solid #e2e8f0"}}>
          <span style={{fontSize:"13px",color:"#64748b",fontWeight:600}}>Locked in Escrow</span>
          <h2 style={{margin:"6px 0 0"}}>${Locked.toFixed(2)} USD</h2>
        </div>
      </div>

      {User?.IsPouncer&&(
        <form onSubmit={HandlePayoutSubmit} style={{border:"1px solid #e2e8f0",borderRadius:"10px",padding:"20px",background:"#fff",display:"flex",flexWrap:"wrap",gap:"12px",alignItems:"flex-end"}}>
          <div>
            <label style={{display:"block",fontSize:"13px",fontWeight:600,marginBottom:"4px"}}>Payout Destination</label>
            {Methods.length>0?(
              <select
                value={MethodId||Methods[0]?.MethodId||""}
                onChange={(E)=>SetMethodId(E.target.value)}
                style={{padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
              >
                {Methods.map((M)=>(
                  <option key={M.MethodId} value={M.MethodId}>
                    #{M.MethodId} — {M.ProviderName||M.MethodType||"Payout Method"} {M.AccountMask||""}
                  </option>
                ))}
              </select>
            ):(
              <input
                type="number"
                min={1}
                placeholder="Method ID (e.g. 1)"
                value={MethodId}
                onChange={(E)=>SetMethodId(E.target.value)}
                style={{padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
              />
            )}
          </div>

          <div>
            <label style={{display:"block",fontSize:"13px",fontWeight:600,marginBottom:"4px"}}>Withdrawal Amount ($20 min)</label>
            <input
              type="number"
              min={20}
              max={50000}
              step="0.01"
              value={AmountUsd}
              onChange={(E)=>SetAmountUsd(E.target.value)}
              style={{padding:"9px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
            />
          </div>

          <button type="submit" disabled={PayoutMutation.isPending} style={{padding:"10px 18px",borderRadius:"6px",border:"none",background:"#1dbf73",color:"#fff",fontWeight:700,cursor:"pointer"}}>
            {PayoutMutation.isPending?"Requesting...":"Request Payout"}
          </button>
        </form>
      )}

      {Payouts.length>0&&(
        <div>
          <h2>Payout Requests</h2>
          <table style={{width:"100%",borderCollapse:"collapse"}}>
            <thead>
              <tr style={{textAlign:"left",borderBottom:"2px solid #e2e8f0"}}>
                <th style={{padding:"8px"}}>ID</th>
                <th style={{padding:"8px"}}>Amount</th>
                <th style={{padding:"8px"}}>Status</th>
                <th style={{padding:"8px"}}>Requested</th>
              </tr>
            </thead>
            <tbody>
              {Payouts.map((P)=>(
                <tr key={P.PayoutId} style={{borderBottom:"1px solid #f1f5f9"}}>
                  <td style={{padding:"8px"}}>#{P.PayoutId}</td>
                  <td style={{padding:"8px"}}>${Number(P.AmountUsd||0).toFixed(2)}</td>
                  <td style={{padding:"8px",textTransform:"capitalize"}}>{P.PayoutStatus||P.Status}</td>
                  <td style={{padding:"8px"}}>{P.RequestedAt?new Date(P.RequestedAt).toLocaleDateString():"—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div>
        <h2>Recent Ledger Entries</h2>
        {Ledger.length===0?(
          <p style={{color:"#64748b"}}>No ledger transactions recorded yet.</p>
        ):(
          <table style={{width:"100%",borderCollapse:"collapse"}}>
            <thead>
              <tr style={{textAlign:"left",borderBottom:"2px solid #e2e8f0"}}>
                <th style={{padding:"8px"}}>Ref</th>
                <th style={{padding:"8px"}}>Type</th>
                <th style={{padding:"8px"}}>Bucket</th>
                <th style={{padding:"8px"}}>Dir</th>
                <th style={{padding:"8px"}}>Amount</th>
                <th style={{padding:"8px"}}>Description</th>
              </tr>
            </thead>
            <tbody>
              {Ledger.map((Entry)=>(
                <tr key={Entry.EntryId} style={{borderBottom:"1px solid #f1f5f9"}}>
                  <td style={{padding:"8px",fontFamily:"monospace"}}>{Entry.ReferenceCode}</td>
                  <td style={{padding:"8px"}}>{Entry.TxnType}</td>
                  <td style={{padding:"8px"}}>{Entry.AccountBucket}</td>
                  <td style={{padding:"8px",fontWeight:700,color:Entry.Direction==="CR"?"#15803d":"#b91c1c"}}>{Entry.Direction}</td>
                  <td style={{padding:"8px"}}>${Number(Entry.AmountUsd||0).toFixed(2)}</td>
                  <td style={{padding:"8px",color:"#475569"}}>{Entry.Description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default Wallet;