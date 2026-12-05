import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { Loader } from "../../components";
import { axiosFetch } from "../../utils";
import "./Messages.scss";

const Messages=()=>{
  const User=useRecoilValue(userState);
  const Navigate=useNavigate();
  const [ContextType,SetContextType]=useState("direct");
  const [ContextId,SetContextId]=useState("");

  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);

  const {isLoading,error,data:Engagements=[]}=useQuery({
    queryKey:["engagements"],
    queryFn:async()=>{
      const Res=await axiosFetch.get("/engagements");
      return Res.data.Engagements||[];
    }
  });

  const HandleOpenThread=(Event)=>{
    Event.preventDefault();
    const ParsedId=Number(ContextId);
    if(!Number.isInteger(ParsedId)||ParsedId<=0){
      toast.error("Enter a valid numeric ID.");
      return;
    }
    Navigate(`/message/${ParsedId}?context=${ContextType}`);
  };

  return(
    <div className="messages">
      <div className="container">
        <div className="title" style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"12px"}}>
          <h1>Messages &amp; Threads</h1>

          <form onSubmit={HandleOpenThread} style={{display:"flex",gap:"8px",alignItems:"center"}}>
            <select
              value={ContextType}
              onChange={(E)=>SetContextType(E.target.value)}
              style={{padding:"9px 10px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
            >
              <option value="direct">Direct (User ID)</option>
              <option value="engagement">Engagement ID</option>
              <option value="project">Project / Hunt ID</option>
            </select>
            <input
              type="number"
              min={1}
              placeholder="Enter ID..."
              value={ContextId}
              onChange={(E)=>SetContextId(E.target.value)}
              style={{padding:"9px 10px",borderRadius:"6px",border:"1px solid #cbd5e1",width:"130px"}}
            />
            <button type="submit">Open Chat</button>
          </form>
        </div>

        {isLoading?(
          <div className="loader"><Loader /></div>
        ):error?(
          <p>{error.CleanMessage||"Failed to load engagement threads."}</p>
        ):Engagements.length===0?(
          <p>No active engagement threads yet. Use the selector above to start a direct or project thread by ID.</p>
        ):(
          <table>
            <thead>
              <tr>
                <th>Engagement</th>
                <th>Counterparty</th>
                <th>Context</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {Engagements.map((Eng)=>{
                const IsClientRole=Eng.ClientId===User?.UserId;
                const Counterparty=IsClientRole
                  ?(Eng.PouncerName||`Pouncer #${Eng.PouncerId}`)
                  :(Eng.ClientName||`Client #${Eng.ClientId}`);
                const Title=Eng.Title||Eng.ClawTitle||Eng.ProjectTitle||`Engagement #${Eng.EngagementId}`;
                const Status=String(Eng.EscrowStatus||Eng.EngagementStatus||Eng.Status||"active");

                return(
                  <tr key={Eng.EngagementId}>
                    <td>
                      <Link className="link" to={`/message/${Eng.EngagementId}?context=engagement`}>
                        <strong>#{Eng.EngagementId}</strong> — {Title}
                      </Link>
                    </td>
                    <td>{Counterparty}</td>
                    <td>Engagement Room</td>
                    <td style={{textTransform:"capitalize"}}>{Status.replace(/_/g," ")}</td>
                    <td>
                      <Link className="link" to={`/message/${Eng.EngagementId}?context=engagement`}>
                        <button type="button">Open Thread</button>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default Messages;