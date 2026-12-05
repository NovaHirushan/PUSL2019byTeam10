import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import { userState } from "../../atoms";
import { Loader } from "../../components";
import { axiosFetch } from "../../utils";
import "./Orders.scss";

const Orders=()=>{
  const Navigate=useNavigate();
  const User=useRecoilValue(userState);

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

  if(isLoading){
    return(
      <div className="engagements-page" style={{textAlign:"center",padding:"64px 24px"}}>
        <Loader size={44} />
      </div>
    );
  }

  if(error){
    return(
      <div className="engagements-page">
        <div className="card-surface" style={{padding:"32px"}}>
          <p>{error.CleanMessage||"Failed to load engagements."}</p>
        </div>
      </div>
    );
  }

  return(
    <div className="engagements-page">
      <div className="page-header">
        <div>
          <h1>My Engagements</h1>
          <p>Manage active escrow contracts, NDA signatures, milestone deliveries, and thread rooms.</p>
        </div>
        <div style={{display:"flex",gap:"10px"}}>
          <Link to="/gigs" className="btn-secondary">Explore Claws</Link>
          <Link to="/hunts" className="btn-dark">Browse Hunts</Link>
        </div>
      </div>

      {Engagements.length===0?(
        <div className="card-surface" style={{padding:"48px 24px",textAlign:"center"}}>
          <p style={{color:"var(--text-secondary)",marginBottom:"16px"}}>
            No active or past engagements yet. Commission an AI Claw or post a Hunt to get started.
          </p>
          <Link to="/gigs" className="btn-primary">Browse Marketplace</Link>
        </div>
      ):(
        <div className="card-surface table-card">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Role &amp; Counterparty</th>
                <th>Engagement</th>
                <th>Escrow Total</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {Engagements.map((Eng)=>{
                const IsClientRole=Eng.ClientId===User?.UserId;
                const CounterpartyName=IsClientRole
                  ?(Eng.PouncerName||`Pouncer #${Eng.PouncerId}`)
                  :(Eng.ClientName||`Client #${Eng.ClientId}`);
                const Title=Eng.Title||Eng.ClawTitle||Eng.ProjectTitle||(Eng.ClawTierId?"Claw Package Engagement":"Project Hunt Engagement");
                const Amount=Number(Eng.TotalAmountUsd??Eng.GrossAmountUsd??Eng.EscrowTotalUsd??0);
                const RawStatus=String(Eng.EscrowStatus||Eng.EngagementStatus||Eng.Status||"pending");
                const NeedsFunding=IsClientRole&&["pending","unfunded","created","awaiting_funding"].includes(RawStatus.toLowerCase());

                return(
                  <tr key={Eng.EngagementId}>
                    <td style={{fontFamily:"var(--font-mono)",fontWeight:700}}>#{Eng.EngagementId}</td>
                    <td>
                      <span className={IsClientRole?"role-badge client":"role-badge pouncer"}>
                        {IsClientRole?"Client":"Pouncer"}
                      </span>
                      <div style={{fontSize:"12px",color:"var(--text-muted)",marginTop:"4px"}}>
                        with {CounterpartyName}
                      </div>
                    </td>
                    <td style={{fontWeight:600}}>{Title}</td>
                    <td style={{fontFamily:"var(--font-mono)",fontWeight:700}}>${Amount.toFixed(2)}</td>
                    <td style={{textTransform:"capitalize"}}>{RawStatus.replace(/_/g," ")}</td>
                    <td>
                      <div className="action-group">
                        {NeedsFunding&&(
                          <button
                            type="button"
                            className="btn-primary"
                            style={{padding:"7px 12px",fontSize:"12px"}}
                            onClick={()=>Navigate(`/pay/${Eng.EngagementId}`)}
                          >
                            Fund Escrow
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-dark"
                          style={{padding:"7px 12px",fontSize:"12px"}}
                          onClick={()=>Navigate(`/engagements/${Eng.EngagementId}`)}
                        >
                          Workspace
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{padding:"7px 12px",fontSize:"12px"}}
                          onClick={()=>Navigate(`/message/${Eng.EngagementId}?context=engagement`)}
                        >
                          Chat
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Orders;