import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { Loader } from "../../components";
import { axiosFetch } from "../../utils";

const Admin=()=>{
  const User=useRecoilValue(userState);
  const QueryClient=useQueryClient();
  const [DisputeNotes,SetDisputeNotes]=useState({});
  const [DisputeOutcomes,SetDisputeOutcomes]=useState({});

  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);

  const {isLoading,error,data}=useQuery({
    queryKey:["admin-overview"],
    enabled:Boolean(User?.StaffRole),
    queryFn:async()=>{
      const Res=await axiosFetch.get("/admin/overview");
      return Res.data;
    }
  });

  const RefreshAdmin=()=>QueryClient.invalidateQueries({queryKey:["admin-overview"]});

  const DlpMutation=useMutation({
    mutationFn:async({IncidentId,Decision})=>{
      const Res=await axiosFetch.post(`/admin/dlp/${IncidentId}/resolve`,{Decision});
      return Res.data;
    },
    onSuccess:(_,Vars)=>{
      toast.success(`DLP incident marked as ${Vars.Decision.replace("_"," ")}.`);
      RefreshAdmin();
    },
    onError:(Err)=>toast.error(Err.CleanMessage||"Failed to resolve DLP incident.")
  });

  const DisputeMutation=useMutation({
    mutationFn:async(DisputeId)=>{
      const Outcome=DisputeOutcomes[DisputeId]||"split_settlement";
      const Notes=(DisputeNotes[DisputeId]||"").trim();
      if(Notes.length<5)throw new Error("Enter at least 5 characters of resolution notes.");
      const Res=await axiosFetch.post(`/admin/disputes/${DisputeId}/resolve`,{
        ResolutionOutcome:Outcome,
        ResolutionNotes:Notes
      });
      return Res.data;
    },
    onSuccess:()=>{
      toast.success("Dispute resolved and escrow settled.");
      RefreshAdmin();
    },
    onError:(Err)=>toast.error(Err.CleanMessage||Err.message||"Failed to resolve dispute.")
  });

  const JobsMutation=useMutation({
    mutationFn:async()=>{
      const Res=await axiosFetch.post("/admin/jobs/run");
      return Res.data;
    },
    onSuccess:(ResData)=>{
      toast.success(`Batch jobs completed. Late engagements flagged: ${ResData.LateEngagementsCount??0}`);
      RefreshAdmin();
    },
    onError:(Err)=>toast.error(Err.CleanMessage||"Batch job execution failed.")
  });

  if(!User?.StaffRole){
    return(
      <div style={{maxWidth:"900px",margin:"40px auto",padding:"0 20px"}}>
        <h1>Staff Access Required</h1>
        <p>Your account does not have an active AdminStaff role.</p>
      </div>
    );
  }

  if(isLoading){
    return<div style={{textAlign:"center",padding:"48px"}}><Loader size={40} /></div>;
  }

  if(error){
    return<div style={{maxWidth:"1000px",margin:"40px auto",padding:"0 20px"}}><p>{error.CleanMessage||"Failed to load Admin overview."}</p></div>;
  }

  const {DlpQueue=[],Disputes=[],LedgerProof={}}=data||{};
  const NetImbalance=Number(LedgerProof?.NetLedgerImbalanceUsd||0);

  return(
    <div style={{maxWidth:"1200px",margin:"32px auto",padding:"0 20px",display:"flex",flexDirection:"column",gap:"28px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"12px"}}>
        <div>
          <h1 style={{margin:0}}>Pouncers Staff Command Center</h1>
          <p style={{margin:"4px 0 0",color:"#64748b"}}>Role: <strong>{User.StaffRole}</strong></p>
        </div>

        <button
          type="button"
          disabled={JobsMutation.isPending}
          onClick={()=>JobsMutation.mutate()}
          style={{padding:"10px 18px",borderRadius:"6px",border:"none",background:"#0f172a",color:"#fff",fontWeight:600,cursor:"pointer"}}
        >
          {JobsMutation.isPending?"Running Maintenance Jobs...":"Run Clearance & SLA Jobs"}
        </button>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(220px, 1fr))",gap:"14px"}}>
        <div style={{padding:"16px",borderRadius:"8px",border:"1px solid #e2e8f0",background:"#fff"}}>
          <span style={{fontSize:"12px",color:"#64748b"}}>Total Ledger Debits</span>
          <h3 style={{margin:"6px 0 0"}}>${Number(LedgerProof?.TotalDebitsUsd||0).toFixed(2)}</h3>
        </div>
        <div style={{padding:"16px",borderRadius:"8px",border:"1px solid #e2e8f0",background:"#fff"}}>
          <span style={{fontSize:"12px",color:"#64748b"}}>Total Ledger Credits</span>
          <h3 style={{margin:"6px 0 0"}}>${Number(LedgerProof?.TotalCreditsUsd||0).toFixed(2)}</h3>
        </div>
        <div style={{padding:"16px",borderRadius:"8px",border:"1px solid #e2e8f0",background:NetImbalance===0?"#ecfdf5":"#fef2f2"}}>
          <span style={{fontSize:"12px",color:"#64748b"}}>Double-Entry Imbalance</span>
          <h3 style={{margin:"6px 0 0",color:NetImbalance===0?"#047857":"#b91c1c"}}>${NetImbalance.toFixed(2)}</h3>
        </div>
      </div>

      <div>
        <h2>DLP Quarantine Queue ({DlpQueue.length})</h2>
        {DlpQueue.length===0?(
          <p style={{color:"#64748b"}}>No DLP incidents in the queue.</p>
        ):(
          <div style={{display:"flex",flexDirection:"column",gap:"10px"}}>
            {DlpQueue.map((Inc)=>(
              <div key={Inc.IncidentId} style={{border:"1px solid #e2e8f0",borderRadius:"8px",padding:"16px",background:"#fff",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"12px"}}>
                <div>
                  <strong>#{Inc.IncidentId} &bull; {Inc.MatchedCategory}</strong> (Risk: {Inc.RiskScore}/100) &bull; Status: <strong>{Inc.IncidentStatus}</strong>
                  <div style={{fontSize:"13px",color:"#475569",marginTop:"4px"}}>
                    Redacted Snippet: <code>{Inc.SnippetRedacted}</code>
                  </div>
                </div>
                {Inc.IncidentStatus==="quarantined"&&(
                  <div style={{display:"flex",gap:"8px"}}>
                    <button
                      type="button"
                      disabled={DlpMutation.isPending}
                      onClick={()=>DlpMutation.mutate({IncidentId:Inc.IncidentId,Decision:"confirmed_violation"})}
                      style={{padding:"7px 12px",borderRadius:"6px",border:"none",background:"#dc2626",color:"#fff",fontWeight:600,cursor:"pointer"}}
                    >
                      Confirm Violation
                    </button>
                    <button
                      type="button"
                      disabled={DlpMutation.isPending}
                      onClick={()=>DlpMutation.mutate({IncidentId:Inc.IncidentId,Decision:"false_positive"})}
                      style={{padding:"7px 12px",borderRadius:"6px",border:"1px solid #cbd5e1",background:"#fff",fontWeight:600,cursor:"pointer"}}
                    >
                      Clear (False Positive)
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2>Escrow Disputes ({Disputes.length})</h2>
        {Disputes.length===0?(
          <p style={{color:"#64748b"}}>No disputes filed.</p>
        ):(
          <div style={{display:"flex",flexDirection:"column",gap:"12px"}}>
            {Disputes.map((Disp)=>{
              const IsOpen=["open","under_review"].includes(String(Disp.DisputeStatus||"").toLowerCase());
              return(
                <div key={Disp.DisputeId} style={{border:"1px solid #e2e8f0",borderRadius:"8px",padding:"16px",background:"#fff"}}>
                  <div style={{display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:"8px"}}>
                    <strong>Dispute #{Disp.DisputeId} (Engagement #{Disp.EngagementId})</strong>
                    <span>Held Escrow: <strong>${Number(Disp.HeldEscrowUsd||0).toFixed(2)}</strong> &bull; Status: <strong>{Disp.DisputeStatus}</strong></span>
                  </div>
                  <div style={{fontSize:"13px",color:"#64748b",margin:"4px 0"}}>
                    Client: {Disp.ClientName} vs. Pouncer: {Disp.PouncerName} &bull; Reason: {Disp.ReasonCode}
                  </div>
                  <p style={{margin:"6px 0 12px"}}>{Disp.Description}</p>

                  {IsOpen&&(
                    <div style={{display:"flex",flexWrap:"wrap",gap:"10px",alignItems:"center"}}>
                      <select
                        value={DisputeOutcomes[Disp.DisputeId]||"split_settlement"}
                        onChange={(E)=>SetDisputeOutcomes({...DisputeOutcomes,[Disp.DisputeId]:E.target.value})}
                        style={{padding:"8px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
                      >
                        <option value="split_settlement">Split Settlement (50/50)</option>
                        <option value="resolved_client">Refund Client</option>
                        <option value="resolved_pouncer">Release to Pouncer</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Staff ruling notes (min 5 chars)..."
                        value={DisputeNotes[Disp.DisputeId]||""}
                        onChange={(E)=>SetDisputeNotes({...DisputeNotes,[Disp.DisputeId]:E.target.value})}
                        style={{flex:1,minWidth:"220px",padding:"8px",borderRadius:"6px",border:"1px solid #cbd5e1"}}
                      />
                      <button
                        type="button"
                        disabled={DisputeMutation.isPending}
                        onClick={()=>DisputeMutation.mutate(Disp.DisputeId)}
                        style={{padding:"8px 16px",borderRadius:"6px",border:"none",background:"#1dbf73",color:"#fff",fontWeight:600,cursor:"pointer"}}
                      >
                        Settle Dispute
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Admin;