import { Link } from "react-router-dom";
import StarRating from "../ui/StarRating";
import UserAvatar from "../ui/UserAvatar";
import "./ProjectCard.scss";

const Tones={open:"Info",in_progress:"Info",completed:"Success",cancelled:"Danger"};
const Usd=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});

const Money=(Val)=>Usd.format(Number(Val)||0);
const StatusLabel=(Val)=>{
  const Text=String(Val||"draft").replace(/_/g," ");
  return Text.charAt(0).toUpperCase()+Text.slice(1);
};
const DueLabel=(Val)=>{
  const Day=Val?new Date(Val):null;
  return Day&&!Number.isNaN(Day.getTime())?`Due ${Day.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}`:"No deadline set";
};

const ProjectCard=({Hunt})=>{
  const Status=String(Hunt?.Status||"draft");
  const Needed=Number(Hunt?.PositionsNeeded)||0;
  const Open=Math.max(0,Needed-(Number(Hunt?.PositionsFilled)||0));
  return(
    <Link to={`/hunts/${Hunt.ProjectId}`} className="Card HuntCard">
      <div className="HuntTop">
        <span className={`Badge ${Tones[Status]||""}`.trim()}>{StatusLabel(Status)}</span>
        {Hunt.NdaRequired?<span className="Badge">NDA required</span>:null}
      </div>
      <h3>{Hunt.Title||"Untitled Hunt"}</h3>
      <p className="HuntMeta"><span>{Hunt.CategoryName||"Uncategorized"}</span></p>
      <div className="HuntClient">
        <UserAvatar UserId={Hunt.ClientId} Name={Hunt.ClientName} Size={28} />
        <div className="HuntClientText">
          <span className="HuntClientName">{Hunt.ClientName||"Client"}</span>
          <StarRating Value={Hunt.ClientRating} Count={Hunt.ClientReviewCount} Size={12} EmptyText="New client" />
        </div>
      </div>
      <dl className="HuntFacts">
        <div><dt>Budget</dt><dd>{Money(Hunt.BudgetLabor)}</dd></div>
        <div><dt>Compute budget</dt><dd>{Money(Hunt.CloudComputeBudget)}</dd></div>
        <div><dt>Proposals</dt><dd>{Number(Hunt.ProposalTally)||0}</dd></div>
        <div><dt>Open seats</dt><dd>{Open} of {Needed}</dd></div>
      </dl>
      <p className="HuntFoot">{DueLabel(Hunt.DeadlineDate)}</p>
    </Link>
  );
};

export default ProjectCard;
