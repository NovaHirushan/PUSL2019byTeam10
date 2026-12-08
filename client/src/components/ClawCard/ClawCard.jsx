import { Link } from "react-router-dom";
import ClawBanner from "../ui/ClawBanner";
import StarRating from "../ui/StarRating";
import UserAvatar from "../ui/UserAvatar";
import "./ClawCard.scss";

const Money=(Value)=>Number(Value||0).toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});

const ClawCard=({data:Claw,DomainCode})=>{
  const Reviews=Number(Claw.ReviewCount||0);
  const Rating=Number(Claw.BayesianRating||0);
  const Orders=Number(Claw.OrdersCompleted||0);
  return(
    <Link to={`/claws/${Claw.ClawId}`} className="Card ClawCard" aria-label={`${Claw.Title} by ${Claw.PouncerName||"a Pouncer"}, from ${Money(Claw.StartingPrice)}`}>
      <ClawBanner Claw={Claw} DomainCode={DomainCode} className="ClawCardCover" />
      <div className="ClawCardMeta">
        <span className="ClawCardWho">
          <UserAvatar UserId={Claw.PouncerId} Name={Claw.PouncerName} Size={24} />
          <span className="ClawCardPouncer">{Claw.PouncerName||"Pouncer"}</span>
        </span>
        {Claw.RankName&&<span className="Badge">{Claw.RankName}</span>}
      </div>
      <h3 className="ClawCardTitle">{Claw.Title}</h3>
      <div className="ClawCardStats">
        <StarRating Value={Rating} Count={Reviews} EmptyText="New Claw" />
        {Orders>0&&<small>{Orders} completed</small>}
      </div>
      <div className="ClawCardFoot">
        <small>Basic, Standard, Premium</small>
        <span>From <strong className="Num">{Money(Claw.StartingPrice)}</strong></span>
      </div>
    </Link>
  );
};

export default ClawCard;
