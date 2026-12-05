import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { Loader } from "../../components";
import { axiosFetch } from "../../utils";
import "./Message.scss";

const ValidContexts=["project","engagement","direct"];

const Message=()=>{
  const User=useRecoilValue(userState);
  const {conversationID}=useParams();
  const [SearchParams]=useSearchParams();
  const QueryClient=useQueryClient();

  const RawContext=SearchParams.get("context")||"engagement";
  const ContextType=ValidContexts.includes(RawContext)?RawContext:"engagement";
  const ContextId=Number(conversationID);

  const [Draft,SetDraft]=useState("");
  const [DlpWarning,SetDlpWarning]=useState(null);

  useEffect(()=>{
    window.scrollTo(0,0);
  },[ContextType,ContextId]);

  const {isLoading,error,data:Messages=[]}=useQuery({
    queryKey:["messages",ContextType,ContextId],
    enabled:Number.isInteger(ContextId)&&ContextId>0,
    refetchInterval:4000,
    queryFn:async()=>{
      const Res=await axiosFetch.get(`/messages/${ContextType}/${ContextId}`);
      return Res.data.Messages||[];
    }
  });

  const SendMutation=useMutation({
    mutationFn:async(Body)=>{
      const Res=await axiosFetch.post(`/messages/${ContextType}/${ContextId}`,{Body});
      return Res.data;
    },
    onSuccess:(Data)=>{
      if(Data.Quarantined){
        SetDlpWarning(Data.Reason||"Message blocked by Data Loss Prevention.");
        toast.error("Message quarantined by DLP policy.");
        return;
      }
      SetDlpWarning(null);
      SetDraft("");
      QueryClient.invalidateQueries({queryKey:["messages",ContextType,ContextId]});
    },
    onError:(Err)=>{
      toast.error(Err.CleanMessage||"Failed to send message.");
    }
  });

  const HandleSubmit=(Event)=>{
    Event.preventDefault();
    const Trimmed=Draft.trim();
    if(!Trimmed)return;
    SendMutation.mutate(Trimmed);
  };

  return(
    <div className="message">
      <div className="container">
        <span className="breadcrumbs">
          <Link to="/messages" className="link">Messages</Link> &gt;{" "}
          <span style={{textTransform:"uppercase"}}>{ContextType} #{ContextId}</span>
        </span>

        {DlpWarning&&(
          <div
            style={{
              background:"#fef2f2",
              border:"1px solid #ef4444",
              color:"#991b1b",
              padding:"12px 16px",
              borderRadius:"8px",
              marginTop:"12px",
              display:"flex",
              justifyContent:"space-between",
              alignItems:"center",
              gap:"12px"
            }}
          >
            <span><strong>Security Notice:</strong> {DlpWarning}</span>
            <button
              type="button"
              onClick={()=>SetDlpWarning(null)}
              style={{background:"transparent",border:"none",color:"#991b1b",fontWeight:700,cursor:"pointer"}}
            >
              ✕
            </button>
          </div>
        )}

        {isLoading?(
          <div className="loader"><Loader /></div>
        ):error?(
          <p>{error.CleanMessage||"Failed to load thread."}</p>
        ):(
          <div className="messages">
            {Messages.length===0?(
              <p style={{color:"#64748b",textAlign:"center",margin:"auto"}}>
                No messages in this {ContextType} thread yet. Start the conversation below.
              </p>
            ):(
              Messages.map((Msg)=>{
                const IsOwner=Msg.SenderUserId===User?.UserId;
                const TimeLabel=Msg.CreatedAt
                  ?new Date(Msg.CreatedAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})
                  :"";

                return(
                  <div className={IsOwner?"owner item":"item"} key={Msg._id}>
                    <img src="/media/noavatar.png" alt={Msg.SenderName} />
                    <div>
                      <div style={{fontSize:"11px",opacity:0.75,marginBottom:"4px"}}>
                        {IsOwner?"You":Msg.SenderName} {TimeLabel&&`• ${TimeLabel}`}
                      </div>
                      <p style={{margin:0,whiteSpace:"pre-wrap"}}>{Msg.Body}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        <hr />
        <form className="write" onSubmit={HandleSubmit}>
          <textarea
            cols="30"
            rows="4"
            placeholder="Write a message (keep all contact and payment details inside Pouncers)..."
            value={Draft}
            onChange={(E)=>SetDraft(E.target.value)}
            onKeyDown={(E)=>{
              if(E.key==="Enter"&&!E.shiftKey){
                E.preventDefault();
                HandleSubmit(E);
              }
            }}
          ></textarea>
          <button type="submit" disabled={SendMutation.isPending||!Draft.trim()}>
            {SendMutation.isPending?"Sending...":"Send"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Message;