import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRecoilState } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { Loader } from "../../components";
import { axiosFetch } from "../../utils";
import { FetchCurrentUser } from "../../utils/authService";
import "./Pay.scss";

const PaymentOptions=[
  {Value:"card_sim",Label:"Credit / Debit Card (Simulated)"},
  {Value:"wire_sim",Label:"Bank Wire Transfer (Simulated)"},
  {Value:"wallet_credit",Label:"Pouncers Wallet Balance"}
];

const Pay=()=>{
  const {_id}=useParams();
  const Navigate=useNavigate();
  const [User,SetUser]=useRecoilState(userState);
  const [PaymentMethod,SetPaymentMethod]=useState("card_sim");

  useEffect(()=>{
    window.scrollTo(0,0);
  },[_id]);

  const {isLoading,error,data}=useQuery({
    queryKey:["engagement",_id],
    queryFn:async()=>{
      const Res=await axiosFetch.get(`/engagements/${_id}`);
      return Res.data;
    }
  });

  const FundMutation=useMutation({
    mutationFn:async()=>{
      const Res=await axiosFetch.post(`/engagements/${_id}/fund-escrow`,{PaymentMethod});
      return Res.data;
    },
    onSuccess:async()=>{
      try{
        const FreshUser=await FetchCurrentUser();
        if(FreshUser)SetUser(FreshUser);
      }catch{
        SetUser((Prev)=>Prev);
      }
      toast.success("Escrow funded! Your Pouncer can now begin delivery.");
      Navigate(`/engagements/${_id}`,{replace:true});
    },
    onError:(Err)=>{
      toast.error(Err.CleanMessage||"Failed to fund escrow.");
    }
  });

  if(isLoading){
    return(
      <div className="escrow-pay-page">
        <Loader size={44} />
      </div>
    );
  }

  if(error||!data?.Engagement){
    return(
      <div className="escrow-pay-page">
        <div className="card-surface checkout-card">
          <h1>Escrow Checkout</h1>
          <p>{error?.CleanMessage||"Engagement not found."}</p>
        </div>
      </div>
    );
  }

  const {Engagement,Milestones=[]}=data;
  const TotalAmount=Number(
    Engagement.TotalAmountUsd??
    Engagement.GrossAmountUsd??
    Engagement.EscrowTotalUsd??
    Milestones.reduce((Sum,M)=>Sum+Number(M.AmountUsd||0),0)
  );
  const WalletBalance=Number(User?.AvailableBalanceUsd||0);
  const StatusText=String(Engagement.EscrowStatus||Engagement.EngagementStatus||Engagement.Status||"pending");
  const AlreadyFunded=["funded","in_progress","completed","released"].includes(StatusText.toLowerCase());

  const HandleFundSubmit=(Event)=>{
    Event.preventDefault();
    if(Engagement.ClientId!==User?.UserId){
      toast.error("Only the client on this engagement can fund escrow.");
      return;
    }
    if(PaymentMethod==="wallet_credit"&&WalletBalance<TotalAmount){
      toast.error(`Insufficient wallet balance ($${WalletBalance.toFixed(2)} available).`);
      return;
    }
    FundMutation.mutate();
  };

  return(
    <div className="escrow-pay-page">
      <div className="card-surface checkout-card">
        <div className="checkout-header">
          <span className="badge-emerald" style={{marginBottom:"8px"}}>SQL DOUBLE-ENTRY ESCROW</span>
          <h1>Fund Engagement Escrow</h1>
          <p>
            Funds stay locked safely in escrow and are released only when you approve milestone deliverables.
          </p>
        </div>

        <div className="summary-panel">
          <div className="summary-row">
            <span>Engagement ID</span>
            <strong style={{fontFamily:"var(--font-mono)"}}>#{Engagement.EngagementId}</strong>
          </div>
          <div className="summary-row">
            <span>Contract Type</span>
            <strong>{Engagement.ClawTierId?"Claw Package":"Project Hunt"}</strong>
          </div>
          <div className="summary-row">
            <span>Current Status</span>
            <strong style={{textTransform:"capitalize"}}>{StatusText.replace(/_/g," ")}</strong>
          </div>
          <div className="summary-row total">
            <span>Total Escrow Lock</span>
            <strong>${TotalAmount.toFixed(2)} USD</strong>
          </div>
        </div>

        {Milestones.length>0&&(
          <div className="milestones-list">
            <h4>Escrow Milestones ({Milestones.length})</h4>
            {Milestones.map((M)=>(
              <div key={M.MilestoneId} className="milestone-row">
                <span>{M.SequenceNo}. {M.Title||"Milestone Deliverable"}</span>
                <strong>${Number(M.AmountUsd||0).toFixed(2)}</strong>
              </div>
            ))}
          </div>
        )}

        {AlreadyFunded?(
          <div style={{display:"flex",flexDirection:"column",gap:"10px"}}>
            <p style={{color:"var(--brand-emerald-text)",fontWeight:600}}>
              Escrow is already funded for this engagement.
            </p>
            <button type="button" className="btn-primary" style={{width:"100%"}} onClick={()=>Navigate(`/engagements/${_id}`)}>
              Open Engagement Workspace
            </button>
          </div>
        ):(
          <form className="payment-form" onSubmit={HandleFundSubmit}>
            <span className="form-label">Select Funding Source</span>
            {PaymentOptions.map((Opt)=>(
              <label
                key={Opt.Value}
                className={PaymentMethod===Opt.Value?"method-option selected":"method-option"}
              >
                <span className="option-left">
                  <input
                    type="radio"
                    name="PaymentMethod"
                    value={Opt.Value}
                    checked={PaymentMethod===Opt.Value}
                    onChange={(E)=>SetPaymentMethod(E.target.value)}
                  />
                  {Opt.Label}
                </span>
                {Opt.Value==="wallet_credit"&&(
                  <span className="wallet-tag">Avail: ${WalletBalance.toFixed(2)}</span>
                )}
              </label>
            ))}

            <button
              type="submit"
              className="btn-primary"
              style={{marginTop:"8px",padding:"13px",fontSize:"15px"}}
              disabled={FundMutation.isPending}
            >
              {FundMutation.isPending?"Locking Funds in Escrow...":`Confirm & Lock $${TotalAmount.toFixed(2)}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default Pay;