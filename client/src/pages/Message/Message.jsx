import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import { userState } from "../../atoms";
import { axiosFetch } from "../../utils";
import UserAvatar from "../../components/ui/UserAvatar";
import { StatusBadge } from "../Engagements/Engagements";
import { MarkSeen, RememberProposal } from "../Messages/Messages";
import "./Message.scss";

const Contexts=["proposal","engagement"];
const BodyMax=4000;
const PageSize=50;
const DlpCategories={contact_identifier:"an email address or phone number",social_handle:"an external messaging handle",obfuscated_contact:"a disguised contact detail",off_platform_payment:"a request to pay outside Pouncers"};
const DlpCopy="Off-platform contact details (email, phone, external handles) and outside payment requests are quarantined so your work stays covered by escrow. Trust and Safety reviews held messages; rephrase without them to continue.";
const ReadErr=(Err,Fallback)=>Err?.CleanMessage||Err?.message||Fallback;
const TimeOf=(Value)=>Value?new Date(Value).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}):"";
const DayLabel=(Value)=>{
  if(!Value)return "";
  const Day=new Date(Value);
  const Today=new Date();
  const Yesterday=new Date(Today);
  Yesterday.setDate(Today.getDate()-1);
  if(Day.toDateString()===Today.toDateString())return "Today";
  if(Day.toDateString()===Yesterday.toDateString())return "Yesterday";
  return Day.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"});
};

const ThreadSkeleton=()=>(
  <div className="ThreadFeed" aria-busy="true" aria-label="Loading messages">
    {[0,1,2].map((Key)=>(
      <div key={Key} className={`Bubble${Key===1?" Mine":""}`}>
        <span className="Skeleton BubbleAvatarSk" />
        <div className="BubbleCol"><span className="Skeleton" style={{width:120}} /><span className="Skeleton BubbleSk" /></div>
      </div>
    ))}
  </div>
);

const HeldNote=({Msg,Mine})=>{
  const Category=DlpCategories[Msg.DlpMeta?.Category];
  if(Msg.Status==="blocked")return <p className="BubbleText Held">This message was blocked by Trust and Safety{Category?` for sharing ${Category}`:""}. It was not delivered.</p>;
  return <p className="BubbleText Held">{Mine?`Held for review${Category?`: it appears to share ${Category}`:""}. Only you can see that it was sent.`:"Held for review by Trust and Safety."}</p>;
};

const Message=()=>{
  const User=useRecoilValue(userState);
  const {conversationID}=useParams();
  const [SearchParams]=useSearchParams();
  const Cache=useQueryClient();
  const RawCtx=SearchParams.get("context")||"engagement";
  const Ctx=Contexts.includes(RawCtx)?RawCtx:null;
  const IsValidId=/^[1-9]\d{0,9}$/.test(String(conversationID||""));
  const Id=IsValidId?Number(conversationID):null;
  const Usable=Boolean(Ctx)&&IsValidId;
  const [Draft,SetDraft]=useState("");
  const [Dlp,SetDlp]=useState(null);
  const FeedRef=useRef(null);
  const PinRef=useRef(true);

  useEffect(()=>{window.scrollTo(0,0);SetDlp(null);SetDraft("");PinRef.current=true;},[Ctx,Id]);

  const Query=useInfiniteQuery({
    queryKey:["thread",Ctx,Id],
    enabled:Usable,
    refetchInterval:5000,
    retry:(Count,Err)=>![400,403,404].includes(Err?.Status)&&Count<2,
    queryFn:async({pageParam})=>(await axiosFetch.get(`/messages/${Ctx}/${Id}`,{params:{Limit:PageSize,...(pageParam?{Before:pageParam}:{})}})).data,
    getNextPageParam:(Last)=>Last?.HasMore?Last.NextBefore:undefined
  });

  const Pages=Query.data?.pages||[];
  const Thread=Pages[0]?.Thread||null;
  const Feed=[...Pages].reverse().flatMap((Page)=>Array.isArray(Page?.Messages)?Page.Messages:[]);
  const Newest=Feed[Feed.length-1]?.MessageId||null;

  useEffect(()=>{
    if(!User?.UserId||!Usable)return;
    if(Newest)MarkSeen(User.UserId,Ctx,Id,Newest);
    if(Ctx==="proposal"&&Thread)RememberProposal(User.UserId,Id,Thread.Title);
  },[User?.UserId,Usable,Ctx,Id,Newest,Thread]);

  useLayoutEffect(()=>{
    const Box=FeedRef.current;
    if(Box&&PinRef.current)Box.scrollTop=Box.scrollHeight;
  },[Newest]);

  const Send=useMutation({
    mutationFn:async(Body)=>{
      const {data,status}=await axiosFetch.post(`/messages/${Ctx}/${Id}`,{Body});
      return {...data,Held:status===202||Boolean(data?.Quarantined)};
    },
    onSuccess:(Data)=>{
      PinRef.current=true;
      if(Data.Held)SetDlp({Reason:Data.Reason,Category:Data.Incident?.Category||null,Stored:Data.MessageStored!==false});
      else{SetDlp(null);SetDraft("");}
      Cache.invalidateQueries({queryKey:["thread",Ctx,Id]});
      Cache.invalidateQueries({queryKey:["thread-preview",Ctx,Id]});
    },
    onError:(Err)=>{if(Err?.Status===409)Cache.invalidateQueries({queryKey:["thread",Ctx,Id]});}
  });

  const Submit=(Event)=>{
    Event.preventDefault();
    const Body=Draft.trim();
    if(!Body||Send.isLoading||Body.length>BodyMax)return;
    Send.reset();
    Send.mutate(Body);
  };

  const OnScroll=()=>{
    const Box=FeedRef.current;
    if(Box)PinRef.current=Box.scrollHeight-Box.scrollTop-Box.clientHeight<48;
  };

  if(!Usable||[400,403,404].includes(Query.error?.Status))return(
    <div className="PageShell">
      <div className="EmptyState">
        <h3>Thread not found</h3>
        <p>It does not exist, or you are not a party to this {Ctx==="proposal"?"Proposal":"Engagement"}.</p>
        <Link to="/messages" className="BtnPrimary">Back to Messages</Link>
      </div>
    </div>
  );

  const IsProposal=Ctx==="proposal";
  const Kind=IsProposal?"Proposal":"Engagement";
  const Other=Feed.find((Msg)=>Msg.SenderUserId!==User?.UserId)||null;
  const Closed=Boolean(Thread)&&!Thread.IsOpen;
  const Length=Draft.trim().length;
  const DlpCategory=DlpCategories[Dlp?.Category];

  return(
    <div className="PageShell ThreadPage">
      <Link to="/messages" className="BtnText Back">Messages</Link>
      <header className="Card ThreadHead">
        <div className="ThreadWho">
          <UserAvatar UserId={Other?.SenderUserId} Name={Other?.SenderName||Kind} Size={44} />
          <div className="ThreadTitle">
            <h1>{IsProposal?(Thread?.Title||"Hunt Proposal"):`Engagement #${Id}`}</h1>
            <div className="ThreadMeta">
              <span className={`Badge ${IsProposal?"":"Info"}`.trim()}>{Kind}</span>
              {Thread&&<StatusBadge Status={Thread.Status} />}
              {Closed&&<span className="Badge">closed</span>}
              <small>{Other?.SenderName?`With ${Other.SenderName}`:IsProposal?`Proposal #${Id}`:"Funds held in escrow"}</small>
            </div>
          </div>
        </div>
        <div className="ThreadActions">
          {IsProposal&&Thread?.AwardedEngagementId&&<Link to={`/message/${Thread.AwardedEngagementId}?context=engagement`} className="BtnSecondary">Engagement thread</Link>}
          {!IsProposal&&<Link to={`/orders/${Id}`} className="BtnSecondary">View Engagement</Link>}
          {IsProposal&&Thread?.AwardedEngagementId&&<Link to={`/orders/${Thread.AwardedEngagementId}`} className="BtnSecondary">View Engagement</Link>}
        </div>
      </header>

      <section className="Card ThreadBox" aria-label={`${Kind} messages`}>
        {Query.isLoading?<ThreadSkeleton />:Query.isError?(
          <div className="ThreadPad">
            <div className="Alert" role="alert">
              <span>{ReadErr(Query.error,"Could not load this thread.")}</span>
              <button type="button" className="BtnSecondary" onClick={()=>Query.refetch()}>Try again</button>
            </div>
          </div>
        ):Feed.length===0?(
          <div className="EmptyState">
            <h3>No messages yet</h3>
            <p>{IsProposal?"Ask about scope, data access and milestones before the Proposal is awarded.":"Use this thread for requirements, deliveries and revisions."}</p>
          </div>
        ):(
          <div className="ThreadFeed" ref={FeedRef} onScroll={OnScroll} role="log" aria-live="polite">
            {Query.hasNextPage&&(
              <button type="button" className="BtnText Older" disabled={Query.isFetchingNextPage} onClick={()=>{PinRef.current=false;Query.fetchNextPage();}}>
                {Query.isFetchingNextPage?"Loading...":"Load earlier messages"}
              </button>
            )}
            {Feed.map((Msg,Idx)=>{
              const Mine=Msg.SenderUserId===User?.UserId;
              const Day=DayLabel(Msg.CreatedAt);
              const NewDay=Idx===0||DayLabel(Feed[Idx-1].CreatedAt)!==Day;
              const Held=Msg.Status==="quarantined_dlp"||Msg.Status==="blocked";
              return(
                <div key={Msg.MessageId} className="BubbleWrap">
                  {NewDay&&Day&&<div className="DayRule"><span>{Day}</span></div>}
                  <div className={`Bubble${Mine?" Mine":""}${Held?" IsHeld":""}`}>
                    <UserAvatar UserId={Msg.SenderUserId} Name={Msg.SenderName} Size={32} />
                    <div className="BubbleCol">
                      <div className="BubbleHead">
                        <strong>{Mine?"You":Msg.SenderName||"Member"}</strong>
                        <time dateTime={Msg.CreatedAt}>{TimeOf(Msg.CreatedAt)}</time>
                        {Msg.Status==="quarantined_dlp"&&<span className="Badge Warning">Held</span>}
                        {Msg.Status==="blocked"&&<span className="Badge Danger">Blocked</span>}
                      </div>
                      {Msg.Body!=null?<p className="BubbleText">{Msg.Body}</p>:<HeldNote Msg={Msg} Mine={Mine} />}
                      {Held&&Msg.Body!=null&&Msg.DlpMeta?.Category&&<small className="BubbleFlag">Flagged: {String(Msg.DlpMeta.Category).replace(/_/g," ")}{Msg.DlpMeta.RiskScore!=null?`, risk ${Msg.DlpMeta.RiskScore}`:""}</small>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <form className="Composer" onSubmit={Submit} noValidate>
          {Dlp&&(
            <div className="Alert Warning" role="alert">
              <span><strong>Message held for review.</strong> {DlpCategory?`It appears to share ${DlpCategory}. `:""}{DlpCopy}{Dlp.Stored?"":" The held copy could not be saved; nothing was delivered."}</span>
              <button type="button" className="BtnText" onClick={()=>SetDlp(null)}>Dismiss</button>
            </div>
          )}
          {Send.isError&&<div className="Alert" role="alert"><span>{ReadErr(Send.error,"Could not send your message.")}</span></div>}
          {Closed?(
            <div className="Alert Info" role="status">
              <span>
                This {Kind} thread is closed ({String(Thread.Status).replace(/_/g," ")}).
                {Thread.AwardedEngagementId?<> Continue in <Link to={`/message/${Thread.AwardedEngagementId}?context=engagement`}>Engagement #{Thread.AwardedEngagementId}</Link>.</>:" New messages are disabled."}
              </span>
            </div>
          ):(
            <>
              <div className="Field">
                <label htmlFor="Draft">Message</label>
                <textarea
                  id="Draft"
                  className="Input ComposerInput"
                  rows={3}
                  maxLength={BodyMax}
                  value={Draft}
                  readOnly={Send.isLoading}
                  disabled={Query.isLoading}
                  placeholder="Write a message. Keep contact and payment details on Pouncers."
                  onChange={(Event)=>SetDraft(Event.target.value)}
                  onKeyDown={(Event)=>{if(Event.key==="Enter"&&!Event.shiftKey){Submit(Event);}}}
                />
              </div>
              <div className="ComposerBar">
                <small>{Length} / {BodyMax}. Enter to send, Shift+Enter for a new line.</small>
                <button type="submit" className="BtnPrimary" disabled={Send.isLoading||!Length||Query.isLoading}>{Send.isLoading?"Sending...":"Send"}</button>
              </div>
            </>
          )}
        </form>
      </section>
    </div>
  );
};

export default Message;
