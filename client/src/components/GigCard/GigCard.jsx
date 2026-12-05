import { Link } from "react-router-dom";
import "./GigCard.scss";

const GigCard=({data})=>{
  const Rating=Number(data.BayesianRating||0);
  const StartingPrice=Number(data.StartingPriceUsd||0);

  return(
    <Link to={`/gig/${data.ClawId}`} className="link">
      <div className="gig-card">
        <div className="card-banner">
          <div className="banner-top">
            <span className="domain-tag">{data.DomainCode||"AI"}</span>
            {data.RankTitle&&<span className="rank-tag">{data.RankTitle}</span>}
          </div>
          <div className="specialty-title">{data.SpecialtyName}</div>
        </div>

        <div className="card-body">
          <div className="pouncer-row">
            <img src="/media/noavatar.png" alt={data.PouncerName} />
            <span>{data.PouncerName}</span>
          </div>

          <p className="claw-title">{data.Title}</p>

          <div className="rating-row">
            <span className="star-icon">&#9733;</span>
            <span className="rating-val">{Rating>0?Rating.toFixed(2):"New"}</span>
            {data.OnTimePct!=null&&(
              <span className="ontime-val">({Number(data.OnTimePct).toFixed(0)}% on-time)</span>
            )}
          </div>
        </div>

        <div className="card-footer">
          <span className="domain-name">{data.DomainName}</span>
          <div className="price-block">
            <span>STARTING AT</span>
            <strong>
              {StartingPrice.toLocaleString("en-US",{
                style:"currency",
                currency:"USD",
                maximumFractionDigits:0
              })}
            </strong>
          </div>
        </div>
      </div>
    </Link>
  );
};

export default GigCard;