import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { Loader } from "../../components";
import { axiosFetch } from "../../utils";
import "./Gig.scss";

const Gig=()=>{
  const {_id}=useParams();
  const Navigate=useNavigate();
  const User=useRecoilValue(userState);
  const [SelectedTierIdx,SetSelectedTierIdx]=useState(0);

  useEffect(()=>{
    window.scrollTo(0,0);
  },[_id]);

  const {isLoading,error,data}=useQuery({
    queryKey:["claw",_id],
    queryFn:async()=>{
      const Res=await axiosFetch.get(`/claws/${_id}`);
      return Res.data;
    }
  });

  const OrderMutation=useMutation({
    mutationFn:async(TierId)=>{
      const Res=await axiosFetch.post(`/claws/tiers/${TierId}/order`);
      return Res.data;
    },
    onSuccess:(ResData)=>{
      const EngagementId=ResData.Engagement?.EngagementId;
      toast.success("Engagement created! Proceed to fund escrow.");
      if(EngagementId){
        Navigate(`/pay/${EngagementId}`);
      }else{
        Navigate("/orders");
      }
    },
    onError:(Err)=>{
      toast.error(Err.CleanMessage||"Could not create engagement.");
    }
  });

  if(isLoading){
    return(
      <div className="claw-detail-page" style={{textAlign:"center",padding:"64px 24px"}}>
        <Loader size={44} />
      </div>
    );
  }

  if(error||!data?.Claw){
    return(
      <div className="claw-detail-page">
        <div className="card-surface" style={{padding:"32px"}}>
          <p>{error?.CleanMessage||"Claw not found."}</p>
        </div>
      </div>
    );
  }

  const {Claw,Tiers=[],Addons=[],Faqs=[]}=data;
  const ActiveTier=Tiers[SelectedTierIdx]||Tiers[0]||null;
  const ActiveTierId=ActiveTier?(ActiveTier.ClawTierId??ActiveTier.TierId):null;
  const LaborUsd=Number(ActiveTier?.LaborPriceUsd||0);
  const ComputeUsd=Number(ActiveTier?.EstimatedComputeUsd||0);
  const TotalUsd=LaborUsd+ComputeUsd;
  const Rating=Number(Claw.BayesianRating||0);

  const HandleOrderClick=()=>{
    if(!User){
      toast.error("Sign in to order this Claw.");
      Navigate("/login",{state:{from:`/gig/${_id}`}});
      return;
    }
    if(User.UserId===Claw.PouncerId){
      toast.error("You cannot order your own Claw.");
      return;
    }
    if(!User.IsClient){
      toast.error("Client permissions are required to place an order.");
      return;
    }
    if(!ActiveTierId){
      toast.error("Please select a valid package tier.");
      return;
    }
    OrderMutation.mutate(ActiveTierId);
  };

  const HandleMessagePouncer=()=>{
    if(!User){
      Navigate("/login",{state:{from:`/gig/${_id}`}});
      return;
    }
    if(Claw.PouncerId){
      Navigate(`/message/${Claw.PouncerId}?context=direct`);
    }else{
      Navigate("/messages");
    }
  };

  const TierBox=(
    <div className="tier-checkout-card">
      {Tiers.length>0&&(
        <div className="tier-tabs">
          {Tiers.map((Tier,Idx)=>{
            const Label=Tier.TierName||Tier.TierCode||["Basic","Standard","Premium"][Idx]||`Tier ${Idx+1}`;
            return(
              <button
                key={Tier.ClawTierId??Tier.TierId??Idx}
                type="button"
                className={Idx===SelectedTierIdx?"active":""}
                onClick={()=>SetSelectedTierIdx(Idx)}
              >
                {Label}
              </button>
            );
          })}
        </div>
      )}

      <div className="tier-body">
        {ActiveTier?(
          <>
            <div className="tier-price-row">
              <h3>{ActiveTier.TierName||ActiveTier.TierCode||"Selected Package"}</h3>
              <h2>${TotalUsd.toLocaleString("en-US",{minimumFractionDigits:0,maximumFractionDigits:2})}</h2>
            </div>

            <div className="cost-breakdown">
              <div>
                <span>Engineering Labor</span>
                <strong>${LaborUsd.toFixed(2)}</strong>
              </div>
              <div>
                <span>Est. Compute Budget</span>
                <strong>${ComputeUsd.toFixed(2)}</strong>
              </div>
            </div>

            {ActiveTier.DeliverablesSummary&&(
              <p className="tier-desc">{ActiveTier.DeliverablesSummary}</p>
            )}

            <div className="tier-metrics">
              <span>&#9201; {ActiveTier.DeliveryDays??ActiveTier.EstimatedDays??"—"} Days Delivery</span>
              {ActiveTier.RevisionsIncluded!=null&&(
                <span>&#8635; {ActiveTier.RevisionsIncluded} Revisions</span>
              )}
            </div>

            <button
              type="button"
              className="btn-primary"
              style={{width:"100%",padding:"13px",fontSize:"15px"}}
              disabled={OrderMutation.isPending}
              onClick={HandleOrderClick}
            >
              {OrderMutation.isPending?"Creating Engagement...":`Order Package ($${TotalUsd.toFixed(2)})`}
            </button>
          </>
        ):(
          <p style={{color:"var(--text-secondary)",fontSize:"14px"}}>No package tiers configured for this Claw.</p>
        )}
      </div>
    </div>
  );

  return(
    <div className="claw-detail-page">
      <div className="detail-grid">
        <div className="main-col">
          <span className="breadcrumbs">
            POUNCERS &gt; {String(Claw.DomainName||"").toUpperCase()} &gt; {String(Claw.SpecialtyName||"").toUpperCase()}
          </span>

          <h1>{Claw.Title}</h1>

          <div className="pouncer-bar">
            <img src="/media/noavatar.png" alt={Claw.PouncerName} />
            <span className="pouncer-name">{Claw.PouncerName}</span>
            {Claw.RankTitle&&<span className="badge-emerald">{Claw.RankTitle}</span>}
            <span className="rating-chip">&#9733; {Rating>0?Rating.toFixed(2):"New"}</span>
          </div>

          <div className="mobile-tier-slot">{TierBox}</div>

          <div className="content-section">
            <h2>About This Claw</h2>
            <p className="summary-text">{Claw.Summary}</p>
          </div>

          {Addons.length>0&&(
            <div className="content-section">
              <h2>Available Add-ons</h2>
              <div className="addon-list">
                {Addons.map((Addon,Idx)=>(
                  <div key={Addon.AddonId??Addon.ClawAddonId??Idx} className="card-surface addon-card">
                    <div>
                      <strong>{Addon.Title||Addon.AddonTitle}</strong>
                      {Addon.Description&&<p>{Addon.Description}</p>}
                    </div>
                    <span className="addon-price">
                      +${Number(Addon.PriceUsd||Addon.AddonPriceUsd||0).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {Faqs.length>0&&(
            <div className="content-section">
              <h2>Frequently Asked Questions</h2>
              <div className="faq-list">
                {Faqs.map((Faq,Idx)=>(
                  <div key={Faq.FaqId??Faq.ClawFaqId??Idx} className="card-surface faq-item">
                    <strong>{Faq.Question}</strong>
                    <p>{Faq.Answer}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="content-section">
            <h2>About The Pouncer</h2>
            <div className="card-surface pouncer-profile-card">
              <div className="profile-top">
                <img src="/media/noavatar.png" alt={Claw.PouncerName} />
                <div className="profile-meta">
                  <strong>{Claw.PouncerName}</strong>
                  <span>{Claw.Headline||"AI Systems Engineer"}</span>
                </div>
                <button type="button" className="btn-secondary" onClick={HandleMessagePouncer}>
                  Message Pouncer
                </button>
              </div>

              <div className="stats-grid">
                <div className="stat-box">
                  <span>Merit Rank</span>
                  <strong>{Claw.RankTitle||Claw.RankCode||"Verified Pouncer"}</strong>
                </div>
                <div className="stat-box">
                  <span>On-Time Delivery</span>
                  <strong>{Claw.OnTimePct!=null?`${Number(Claw.OnTimePct).toFixed(0)}%`:"100%"}</strong>
                </div>
                <div className="stat-box">
                  <span>Bayesian Rating</span>
                  <strong>{Rating>0?`${Rating.toFixed(2)} / 5.00`:"New Pouncer"}</strong>
                </div>
                <div className="stat-box">
                  <span>Specialty</span>
                  <strong>{Claw.SpecialtyName}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="sticky-sidebar">{TierBox}</div>
      </div>
    </div>
  );
};

export default Gig;