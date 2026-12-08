import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { axiosFetch } from "../../utils";
import { HasRole } from "../../utils/authService";
import ClawBanner from "../../components/ui/ClawBanner";
import StarRating from "../../components/ui/StarRating";
import UserAvatar from "../../components/ui/UserAvatar";
import "./ClawDetail.scss";

const TierLabels={basic:"Basic",standard:"Standard",premium:"Premium"};
const NotesMax=1000;
const Money=Val=>`$${Number(Val||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
const ReadErr=Err=>Err?.CleanMessage||Err?.message||"Something went wrong.";

const DetailSkeleton=()=>(
  <div className="ClawDetail" aria-busy="true" aria-label="Loading Claw">
    <div className="DetailGrid">
      <div className="DetailHead">
        <span className="Skeleton" style={{width:160}} />
        <span className="Skeleton" style={{width:"80%",height:32}} />
        <span className="Skeleton" style={{width:240,height:20}} />
        <span className="Skeleton ClawCover" />
      </div>
      <aside className="DetailAside"><div className="Card"><span className="Skeleton" style={{height:36}} /><span className="Skeleton" style={{height:28,width:"50%",marginTop:24}} /><span className="Skeleton" style={{height:64,marginTop:16}} /><span className="Skeleton" style={{height:36,marginTop:24}} /></div></aside>
      <div className="DetailBody"><span className="Skeleton" style={{height:120}} /></div>
    </div>
  </div>
);

const OrderAction=({User,Claw,ClawId,Tier,Notes,SetNotes,Order})=>{
  if(!User)return(
    <div className="OrderNote">
      <p>Sign in with a Client account to order this Claw.</p>
      <Link className="BtnPrimary" to="/login" state={{from:`/claws/${ClawId}`}}>Sign in to order</Link>
    </div>
  );
  if(User.UserId===Claw.PouncerId)return <div className="OrderNote" role="status"><p>This is your Claw. Clients see the order button here.</p><Link className="BtnSecondary" to="/my-claws">Manage your Claws</Link></div>;
  if(!HasRole(User,"Client"))return <div className="OrderNote" role="status"><p>Ordering needs a Client account. You are signed in as a Pouncer.</p></div>;
  const Submit=Event=>{
    Event.preventDefault();
    if(Order.isLoading||!Tier)return;
    const Trimmed=Notes.trim();
    Order.mutate({Tier:Tier.Tier,IntakeNotes:Trimmed?Trimmed:null});
  };
  return(
    <form className="OrderForm" onSubmit={Submit} noValidate>
      <div className="Field">
        <label htmlFor="IntakeNotes">Notes for the Pouncer (optional)</label>
        <textarea id="IntakeNotes" className="Input" maxLength={NotesMax} value={Notes} disabled={Order.isLoading} placeholder="Goals, data sources, constraints" onChange={Event=>SetNotes(Event.target.value)} aria-describedby="NotesTally" />
        <small id="NotesTally" className="NotesTally">{Notes.length}/{NotesMax}</small>
      </div>
      {Order.isError&&<p className="OrderError" role="alert">{ReadErr(Order.error)}</p>}
      <button type="submit" className="BtnPrimary OrderButton" disabled={Order.isLoading||!Tier} aria-busy={Order.isLoading}>{Order.isLoading?"Placing order...":`Order ${TierLabels[Tier?.Tier]||""} for ${Money(Tier?.Price)}`}</button>
    </form>
  );
};

const ClawDetail=()=>{
  const {_id}=useParams();
  const Navigate=useNavigate();
  const User=useRecoilValue(userState);
  const [TierIdx,SetTierIdx]=useState(0);
  const [Notes,SetNotes]=useState("");
  const TabRefs=useRef([]);
  const IsValidId=/^[1-9]\d{0,9}$/.test(String(_id||""));
  useEffect(()=>{window.scrollTo(0,0);SetTierIdx(0);SetNotes("");},[_id]);
  const {isLoading,error,data,refetch}=useQuery({
    queryKey:["claw",_id],
    enabled:IsValidId,
    retry:(Count,Err)=>Err?.Status!==404&&Err?.Status!==400&&Count<2,
    queryFn:async()=>{
      const Res=await axiosFetch.get(`/claws/${_id}`);
      if(!Res.data?.Claw)throw Object.assign(new Error("Claw not found."),{Status:404});
      return Res.data;
    }
  });
  const Order=useMutation({
    mutationFn:async Body=>{
      const Res=await axiosFetch.post(`/claws/${_id}/orders`,Body);
      const EngagementId=Res.data?.Engagement?.EngagementId;
      if(!EngagementId)throw new Error("The order was placed but no Engagement was returned.");
      return EngagementId;
    },
    onSuccess:EngagementId=>{
      toast.success("Engagement created. Fund escrow to start.");
      Navigate(`/orders/${EngagementId}`);
    }
  });
  if(IsValidId&&isLoading)return <DetailSkeleton />;
  if(!IsValidId||error?.Status===404||error?.Status===400)return(
    <div className="ClawDetail">
      <div className="EmptyState"><h3>Claw not found</h3><p>This Claw does not exist or is no longer listed.</p><Link className="BtnPrimary" to="/claws">Browse Claws</Link></div>
    </div>
  );
  if(error)return(
    <div className="ClawDetail">
      <div className="EmptyState"><h3>Could not load this Claw</h3><p>{ReadErr(error)}</p><button type="button" className="BtnSecondary" onClick={()=>refetch()}>Try again</button></div>
    </div>
  );
  const {Claw}=data;
  const Packages=Array.isArray(Claw.Packages)?Claw.Packages:[];
  const Tier=Packages[TierIdx]||Packages[0]||null;
  const Rating=Number(Claw.BayesianRating||0);
  const OnTime=Claw.OnTimeRate!=null?`${Math.round(Number(Claw.OnTimeRate)*100)}%`:"No deliveries yet";
  const PickTier=Idx=>{
    if(Order.isLoading)return;
    SetTierIdx(Idx);
    Order.reset();
  };
  const TabKeys=(Event,Idx)=>{
    const Last=Packages.length-1;
    const Next={ArrowRight:Idx===Last?0:Idx+1,ArrowLeft:Idx===0?Last:Idx-1,Home:0,End:Last}[Event.key];
    if(Next===undefined)return;
    Event.preventDefault();
    PickTier(Next);
    TabRefs.current[Next]?.focus();
  };
  return(
    <div className="ClawDetail">
      <div className="DetailGrid">
        <header className="DetailHead">
          <nav className="Crumbs" aria-label="Breadcrumb"><Link to="/claws">Claws</Link><span aria-hidden="true">/</span><span>{Claw.CategoryName}</span></nav>
          <h1>{Claw.Title}</h1>
          <div className="PouncerBar">
            <UserAvatar UserId={Claw.PouncerId} Name={Claw.PouncerName} Size={32} />
            <strong>{Claw.PouncerName}</strong>
            {Claw.RankName&&<span className="Badge Info">{Claw.RankName}</span>}
            <StarRating className="RatingText" Value={Rating} Count={Claw.ReviewCount} EmptyText="New Pouncer" />
          </div>
          <ClawBanner Claw={Claw} Variant="Hero" className="ClawCover" />
        </header>
        <aside className="DetailAside">
          <section className="Card TierCard" aria-label="Choose a package">
            {Packages.length>0?(
              <>
                <div className="TierTabs" role="tablist" aria-label="Packages">
                  {Packages.map((Pack,Idx)=>(
                    <button key={Pack.Tier} ref={Node=>{TabRefs.current[Idx]=Node;}} id={`TierTab-${Pack.Tier}`} type="button" role="tab" aria-selected={Idx===TierIdx} aria-controls="TierPanel" tabIndex={Idx===TierIdx?0:-1} className={Idx===TierIdx?"Active":""} disabled={Order.isLoading&&Idx!==TierIdx} onClick={()=>PickTier(Idx)} onKeyDown={Event=>TabKeys(Event,Idx)}>{TierLabels[Pack.Tier]||Pack.Tier}</button>
                  ))}
                </div>
                <div id="TierPanel" className="TierPanel" role="tabpanel" aria-labelledby={`TierTab-${Tier.Tier}`}>
                  <div className="TierPrice"><h3>{Tier.PackageName||TierLabels[Tier.Tier]}</h3><span>{Money(Tier.Price)}</span></div>
                  {Tier.PackageDescription&&<p className="TierDeliverables">{Tier.PackageDescription}</p>}
                  <dl className="TierFacts">
                    <div><dt>Delivery</dt><dd>{Tier.DeliveryDays} {Tier.DeliveryDays===1?"day":"days"}</dd></div>
                    <div><dt>Revisions</dt><dd>{Tier.RevisionsIncluded??0}</dd></div>
                    <div><dt>Compute allowance</dt><dd>{Money(Tier.IncludedComputeAllowance)}</dd></div>
                    {Tier.LatencyTargetMs!=null&&<div><dt>Latency target</dt><dd>{Tier.LatencyTargetMs} ms</dd></div>}
                    {Tier.AccuracyTarget!=null&&<div><dt>Accuracy target</dt><dd>{Number(Tier.AccuracyTarget)}%</dd></div>}
                  </dl>
                  <p className="MoneyNote">Funds held in escrow. 5% trust fee; compute passes through with no fee.</p>
                  <OrderAction User={User} Claw={Claw} ClawId={_id} Tier={Tier} Notes={Notes} SetNotes={SetNotes} Order={Order} />
                </div>
              </>
            ):<p className="MoneyNote">No packages are set up for this Claw yet.</p>}
          </section>
        </aside>
        <div className="DetailBody">
          <section className="Section"><h2>About this Claw</h2><p className="Description">{Claw.Description}</p></section>
          <section className="Section">
            <h2>About the Pouncer</h2>
            <div className="Card PouncerCard">
              <div className="PouncerTop"><UserAvatar UserId={Claw.PouncerId} Name={Claw.PouncerName} Size={64} /><div><strong>{Claw.PouncerName}</strong>{Claw.PouncerCountry&&<span>{Claw.PouncerCountry}</span>}</div></div>
              <dl className="StatGrid">
                <div><dt>Merit Rank</dt><dd>{Claw.RankName||"Scout"}</dd></div>
                <div><dt>On-time delivery</dt><dd>{OnTime}</dd></div>
                <div><dt>Rating</dt><dd><StarRating Value={Rating} Count={Claw.ReviewCount} /></dd></div>
                <div><dt>Orders completed</dt><dd>{Claw.OrdersCompleted??0}</dd></div>
              </dl>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default ClawDetail;
