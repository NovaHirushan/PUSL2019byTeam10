import "./StarRating.scss";

const StarRating=({Value,Count,Size=14,EmptyText="No reviews yet",className=""})=>{
  const Rating=Number(Value);
  const Tally=Math.max(0,Number(Count)||0);
  if(!Number.isFinite(Rating)||Rating<=0||Tally===0)return <span className={`StarRating Empty ${className}`.trim()}>{EmptyText}</span>;
  const Label=`${Rating.toFixed(2)} out of 5, ${Tally} ${Tally===1?"review":"reviews"}`;
  return(
    <span className={`StarRating ${className}`.trim()} role="img" aria-label={Label} title={Label}>
      <strong className="StarValue">{Rating.toFixed(2)}</strong>
      <svg className="StarIcon" width={Size} height={Size} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <path d="M10 1.6l2.47 5.18 5.68.7-4.18 3.92 1.08 5.63L10 14.27l-5.05 2.76 1.08-5.63L1.85 7.48l5.68-.7L10 1.6z" fill="currentColor" stroke="currentColor" strokeWidth="0.6" strokeLinejoin="round" />
      </svg>
      <span className="StarCount">({Tally} {Tally===1?"review":"reviews"})</span>
    </span>
  );
};

export default StarRating;
