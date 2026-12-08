import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { axiosFetch } from "../../utils";
import "./Admin.scss";

const Usd=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"});
const Money=(Val)=>Usd.format(Number(Val||0));
const Sum=(Rows,Key)=>(Rows||[]).reduce((Acc,Row)=>Acc+Number(Row?.[Key]||0),0);
const Stamp=(Val)=>Val?new Date(Val).toLocaleString("en-US",{dateStyle:"medium",timeStyle:"short"}):"—";
const Label=(Val)=>String(Val||"—").replace(/_/g," ");
const Tones={
  Info:["open","submitted","shortlisted","in_progress","escrowed","partially_released","under_review","approved"],
  Success:["active","accepted","completed","released","paid","clean","resolved","cleared_false_positive"],
  Warning:["revision_requested","frozen_under_dispute","disputed","restricted","partially_refunded"],
  Danger:["rejected","cancelled","failed","refunded","suspended","banned","infected","confirmed"]
};
const ToneOf=(Val)=>Object.keys(Tones).find((Key)=>Tones[Key].includes(String(Val||"").toLowerCase()))||"";
const StatusBadge=({Value})=><span className={`Badge ${ToneOf(Value)}`}>{Label(Value)}</span>;
const ErrText=(Err,Fallback)=>Err?.CleanMessage||Err?.message||Fallback;
const Months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

const ApiAlert=({Error:Err,Fallback,OnRetry})=>(
  <div className="Alert" role="alert">
    <span>{ErrText(Err,Fallback)}</span>
    {OnRetry&&<button type="button" className="BtnText" onClick={OnRetry}>Retry</button>}
  </div>
);

const Empty=({Title,Copy})=>(
  <div className="EmptyState"><h3>{Title}</h3><p>{Copy}</p></div>
);

const TableSkeleton=({Rows=4})=>(
  <div className="AdminSkeletonTable" aria-busy="true">
    {Array.from({length:Rows}).map((_,Idx)=><span key={Idx} className="Skeleton" />)}
  </div>
);

const Kpi=({Title,Value,Note,Missing})=>(
  <div className="Card AdminKpi">
    <span className="AdminKpiTitle">{Title}</span>
    <strong className="AdminKpiValue">{Missing?"—":Value}</strong>
    {Missing?<span className="Badge">No v3 endpoint</span>:Note&&<span className="AdminKpiNote">{Note}</span>}
  </div>
);

const AnalyticsTab=({Data,IsLoading,Error:Err,OnRetry})=>{
  const Revenue=Data?.Revenue||[];
  const Funnel=(Data?.Funnel||[]).filter((Row)=>Number(Row.Depth)===0);
  const Disputes=Data?.Disputes||[];
  if(Err)return <ApiAlert Error={Err} Fallback="Failed to load platform analytics." OnRetry={OnRetry} />;
  return(
    <div className="AdminStack">
      <div className="AdminKpiGrid">
        {IsLoading?Array.from({length:5}).map((_,Idx)=><span key={Idx} className="Skeleton AdminKpiSkeleton" />):(
          <>
            <Kpi Title="GMV (funds held in escrow, all time)" Value={Money(Sum(Revenue,"GrossEscrowVolume"))} Note={`${Revenue.length} months of ledger activity`} />
            <Kpi Title="Trust fee revenue" Value={Money(Sum(Revenue,"NetFeeRevenue"))} Note="Net platform revenue wallet" />
            <Kpi Title="Active Engagements" Missing />
            <Kpi Title="Open Disputes" Value={Disputes.length} Note={Money(Sum(Disputes,"RemainingEscrow"))+" escrow at stake"} />
            <Kpi Title="Pending Payouts" Missing />
          </>
        )}
      </div>
      <section className="Card AdminSection">
        <h2>Monthly revenue</h2>
        {IsLoading?<TableSkeleton />:Revenue.length===0?<Empty Title="No ledger activity yet" Copy="Revenue appears once the first escrow is funded." />:(
          <div className="AdminTableWrap">
            <table className="Table">
              <thead><tr><th>Month</th><th className="Num">Engagements</th><th className="Num">GMV</th><th className="Num">Trust fee revenue</th><th className="Num">Paid out</th></tr></thead>
              <tbody>
                {Revenue.map((Row)=>(
                  <tr key={`${Row.RevenueYear}-${Row.RevenueMonth}`}>
                    <td>{Months[Number(Row.RevenueMonth)-1]} {Row.RevenueYear}</td>
                    <td className="Num">{Row.EngagementTally}</td>
                    <td className="Num">{Money(Row.GrossEscrowVolume)}</td>
                    <td className="Num">{Money(Row.NetFeeRevenue)}</td>
                    <td className="Num">{Money(Row.TotalPayouts)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="Card AdminSection">
        <h2>Hunt funnel by domain</h2>
        {IsLoading?<TableSkeleton />:Funnel.length===0?<Empty Title="No Hunt data" Copy="Domains appear here once the taxonomy is seeded." />:(
          <div className="AdminTableWrap">
            <table className="Table">
              <thead><tr><th>Domain</th><th className="Num">Hunts</th><th className="Num">Open</th><th className="Num">In progress</th><th className="Num">Completed</th><th className="Num">Proposals</th><th className="Num">Avg budget</th></tr></thead>
              <tbody>
                {Funnel.map((Row)=>(
                  <tr key={Row.CategoryId}>
                    <td>{Row.CategoryName}</td>
                    <td className="Num">{Row.TotalHuntsTally}</td>
                    <td className="Num">{Row.OpenHuntsTally}</td>
                    <td className="Num">{Row.InProgressHuntsTally}</td>
                    <td className="Num">{Row.CompletedHuntsTally}</td>
                    <td className="Num">{Row.TotalProposalsTally}</td>
                    <td className="Num">{Money(Row.AvgBudgetLabor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

const DisputeRow=({Disp,OnResolve,Busy})=>{
  const [Open,SetOpen]=useState(false);
  const [Resolution,SetResolution]=useState("split");
  const [Refund,SetRefund]=useState("");
  const [Note,SetNote]=useState("");
  const [FormErr,SetFormErr]=useState("");
  const Held=Number(Disp.RemainingEscrow||0);
  const Submit=(E)=>{
    E.preventDefault();
    const Clean=Note.trim();
    if(Clean.length<5||Clean.length>1000)return SetFormErr("Ruling note must be 5 to 1000 characters.");
    const Body={Resolution,ResolutionNote:Clean};
    if(Resolution==="split"){
      const Amt=Number(Refund);
      if(Refund===""||!Number.isFinite(Amt)||Amt<0||Amt>Held||Math.round(Amt*100)!==Amt*100)return SetFormErr(`Refund amount must be 0 to ${Money(Held)} with at most 2 decimals.`);
      Body.RefundAmount=Amt;
    }
    SetFormErr("");
    const Words={full_refund:"refund the full escrow to the client",release_to_pouncer:"release the escrow to the Pouncer",split:`refund ${Money(Body.RefundAmount)} to the client and release the rest to the Pouncer`};
    if(!window.confirm(`Resolve Dispute #${Disp.DisputeId} and ${Words[Resolution]}? This settles escrow and cannot be undone.`))return;
    OnResolve({DisputeId:Disp.DisputeId,Body},{onSuccess:()=>SetOpen(false)});
  };
  return(
    <>
      <tr>
        <td>#{Disp.DisputeId}</td>
        <td>#{Disp.EngagementId}<div className="AdminMuted">{Label(Disp.Source)}</div></td>
        <td>{Disp.ClientName}<div className="AdminMuted">vs. {Disp.PouncerName}</div></td>
        <td><StatusBadge Value={Disp.EngagementStatus} /></td>
        <td className="Num">{Money(Disp.EscrowTotal)}</td>
        <td className="Num">{Money(Held)}</td>
        <td className="Num">{OnResolve&&<button type="button" className="BtnSecondary" onClick={()=>SetOpen(!Open)}>{Open?"Close":"Resolve"}</button>}</td>
      </tr>
      {Open&&(
        <tr className="AdminFormRow">
          <td colSpan={7}>
            <form className="AdminInlineForm" onSubmit={Submit}>
              <div className="Field">
                <label htmlFor={`Res${Disp.DisputeId}`}>Resolution</label>
                <select id={`Res${Disp.DisputeId}`} className="Select" value={Resolution} onChange={(E)=>SetResolution(E.target.value)}>
                  <option value="split">Split</option>
                  <option value="full_refund">Full refund to client</option>
                  <option value="release_to_pouncer">Release to Pouncer</option>
                </select>
              </div>
              {Resolution==="split"&&(
                <div className="Field">
                  <label htmlFor={`Amt${Disp.DisputeId}`}>Refund to client (max {Money(Held)})</label>
                  <input id={`Amt${Disp.DisputeId}`} className="Input AdminNumInput" type="number" min="0" max={Held} step="0.01" value={Refund} onChange={(E)=>SetRefund(E.target.value)} />
                </div>
              )}
              <div className="Field AdminGrow">
                <label htmlFor={`Note${Disp.DisputeId}`}>Ruling note</label>
                <input id={`Note${Disp.DisputeId}`} className="Input" type="text" maxLength={1000} placeholder="5 to 1000 characters" value={Note} onChange={(E)=>SetNote(E.target.value)} />
                {FormErr&&<span className="Error">{FormErr}</span>}
              </div>
              <button type="submit" className="BtnPrimary" disabled={Busy}>{Busy?"Settling...":"Settle Dispute"}</button>
            </form>
          </td>
        </tr>
      )}
    </>
  );
};

const DisputesTab=({Data,IsLoading,Error:Err,OnRetry,Mutation})=>{
  const Disputes=Data?.Disputes||[];
  return(
    <section className="Card AdminSection">
      <div className="AdminSectionHead">
        <h2>Dispute resolution queue</h2>
        {!IsLoading&&!Err&&<span className="Badge Info">{Disputes.length} open</span>}
      </div>
      <p className="AdminMuted">The v3 overview returns Engagement and escrow details only; the dispute reason is not exposed yet.</p>
      {Mutation.error&&<ApiAlert Error={Mutation.error} Fallback="Failed to resolve the Dispute." />}
      {Err?<ApiAlert Error={Err} Fallback="Failed to load Disputes." OnRetry={OnRetry} />:IsLoading?<TableSkeleton />:Disputes.length===0?<Empty Title="No open Disputes" Copy="Every Engagement is clear of open Disputes." />:(
        <div className="AdminTableWrap">
          <table className="Table">
            <thead><tr><th>Dispute</th><th>Engagement</th><th>Parties</th><th>Status</th><th className="Num">Escrow total</th><th className="Num">Held now</th><th className="Num">Action</th></tr></thead>
            <tbody>
              {Disputes.map((Disp)=><DisputeRow key={Disp.DisputeId} Disp={Disp} Busy={Mutation.isLoading} OnResolve={Mutation.mutate} />)}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

const PayoutsTab=()=>(
  <section className="Card AdminSection">
    <h2>Payout governance queue</h2>
    <div className="Alert Info"><span>The v3 backend has no admin payout endpoints (list, approve, mark paid, reject). Pouncers can request payouts, but staff cannot act on them from here yet.</span></div>
    <Empty Title="Payout queue unavailable" Copy="Approve, mark-paid and reject controls appear once the admin payout routes ship." />
  </section>
);

const ClawRow=({Claw,OnModerate,Busy})=>{
  const [Reason,SetReason]=useState("");
  const [FormErr,SetFormErr]=useState("");
  const Act=(Decision)=>{
    const Clean=Reason.trim();
    if(Decision!=="active"&&(Clean.length<5||Clean.length>500))return SetFormErr("A 5 to 500 character reason is required to reject or delist.");
    if(Clean&&(Clean.length<5||Clean.length>500))return SetFormErr("Reason must be 5 to 500 characters.");
    SetFormErr("");
    const Words={active:"approve and publish",rejected:"reject (back to draft)",delisted:"delist"};
    if(!window.confirm(`${Words[Decision][0].toUpperCase()+Words[Decision].slice(1)} Claw #${Claw.ClawId} "${Claw.Title}"?`))return;
    OnModerate({ClawId:Claw.ClawId,Body:Clean?{Decision,Reason:Clean}:{Decision}});
  };
  const Full=Number(Claw.ActiveClawsTally)>=Number(Claw.MaxActiveClaws);
  return(
    <tr>
      <td>#{Claw.ClawId}<div className="AdminMuted">{Stamp(Claw.CreatedAt)}</div></td>
      <td><strong>{Claw.Title}</strong><div className="AdminMuted">{Claw.CategoryName} &middot; {(Claw.Packages||[]).length}/3 packages</div></td>
      <td>{Claw.PouncerName}<div className="AdminMuted">{Claw.RankName||"Unranked"} &middot; <span className={Full?"AdminDanger":""}>{Claw.ActiveClawsTally}/{Claw.MaxActiveClaws} active</span></div></td>
      <td className="Num">{Money(Claw.StartingPrice)}</td>
      <td>
        <div className="AdminActions">
          <input className="Input" type="text" maxLength={500} placeholder="Reason (required to reject or delist)" value={Reason} onChange={(E)=>SetReason(E.target.value)} aria-label={`Reason for Claw ${Claw.ClawId}`} />
          <button type="button" className="BtnPrimary" disabled={Busy} onClick={()=>Act("active")}>Approve</button>
          <button type="button" className="BtnSecondary" disabled={Busy} onClick={()=>Act("rejected")}>Reject</button>
          <button type="button" className="BtnSecondary AdminDanger" disabled={Busy} onClick={()=>Act("delisted")}>Delist</button>
        </div>
        {FormErr&&<span className="AdminFieldErr">{FormErr}</span>}
      </td>
    </tr>
  );
};

const ModerationTab=({Overview,ClawsQuery,ClawMutation,DlpMutation})=>{
  const Dlp=Overview.Data?.DlpQueue||[];
  const Claws=ClawsQuery.data?.Claws||[];
  const ResolveDlp=(Inc,Decision)=>{
    const Words=Decision==="confirmed"?"confirm this violation (message stays blocked and the sender gets a strike)":"clear this as a false positive (message is delivered)";
    if(!window.confirm(`DLP incident #${Inc.IncidentId}: ${Words}?`))return;
    DlpMutation.mutate({IncidentId:Inc.IncidentId,Decision});
  };
  return(
    <div className="AdminStack">
      <section className="Card AdminSection">
        <h2>User accounts</h2>
        <Empty Title="Account status controls unavailable" Copy="The v3 backend has no admin route to list, restrict, suspend or ban users yet." />
      </section>
      <section className="Card AdminSection">
        <div className="AdminSectionHead">
          <h2>Claw moderation</h2>
          {ClawsQuery.isSuccess&&<span className="Badge">{ClawsQuery.data?.Tally??Claws.length} pending review</span>}
        </div>
        {ClawMutation.error&&<ApiAlert Error={ClawMutation.error} Fallback="Failed to moderate the Claw." />}
        {ClawsQuery.error?<ApiAlert Error={ClawsQuery.error} Fallback="Failed to load pending Claws." OnRetry={ClawsQuery.refetch} />:ClawsQuery.isLoading?<TableSkeleton />:Claws.length===0?<Empty Title="No Claws awaiting review" Copy="New Claws land here in pending review." />:(
          <div className="AdminTableWrap">
            <table className="Table">
              <thead><tr><th>Claw</th><th>Title</th><th>Pouncer</th><th className="Num">From</th><th>Decision</th></tr></thead>
              <tbody>{Claws.map((Claw)=><ClawRow key={Claw.ClawId} Claw={Claw} Busy={ClawMutation.isLoading} OnModerate={ClawMutation.mutate} />)}</tbody>
            </table>
          </div>
        )}
      </section>
      <section className="Card AdminSection">
        <div className="AdminSectionHead">
          <h2>DLP quarantine review</h2>
          {!Overview.IsLoading&&!Overview.Error&&<span className="Badge Warning">{Dlp.filter((Inc)=>Inc.Status==="open").length} open</span>}
        </div>
        <p className="AdminMuted">Messages flagged for off-platform contact leaks are held until reviewed.</p>
        {DlpMutation.error&&<ApiAlert Error={DlpMutation.error} Fallback="Failed to resolve the DLP incident." />}
        {Overview.Error?<ApiAlert Error={Overview.Error} Fallback="Failed to load the DLP queue." OnRetry={Overview.OnRetry} />:Overview.IsLoading?<TableSkeleton />:Dlp.length===0?<Empty Title="DLP queue is clear" Copy="No quarantined messages need review." />:(
          <div className="AdminTableWrap">
            <table className="Table">
              <thead><tr><th>Incident</th><th>Sender</th><th>Category</th><th className="Num">Risk</th><th>Redacted snippet</th><th>Status</th><th className="Num">Action</th></tr></thead>
              <tbody>
                {Dlp.map((Inc)=>(
                  <tr key={Inc.IncidentId}>
                    <td>#{Inc.IncidentId}<div className="AdminMuted">{Label(Inc.ContextType)} #{Inc.ContextType==="proposal"?Inc.ProposalId:Inc.EngagementId}</div></td>
                    <td>{Inc.SenderName}<div className="AdminMuted">{Inc.SenderActiveStrikes} active strikes &middot; {Label(Inc.SenderStatus)}</div></td>
                    <td>{Label(Inc.Category)}</td>
                    <td className="Num">{Inc.RiskScore}/100</td>
                    <td><code className="AdminSnippet">{Inc.Snippet}</code></td>
                    <td><StatusBadge Value={Inc.Status} />{Inc.ReviewedByName&&<div className="AdminMuted">{Inc.ReviewedByName}</div>}</td>
                    <td className="Num">
                      {Inc.Status==="open"&&(
                        <div className="AdminActions AdminEnd">
                          <button type="button" className="BtnSecondary AdminDanger" disabled={DlpMutation.isLoading} onClick={()=>ResolveDlp(Inc,"confirmed")}>Confirm</button>
                          <button type="button" className="BtnSecondary" disabled={DlpMutation.isLoading} onClick={()=>ResolveDlp(Inc,"cleared_false_positive")}>Clear</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

const Admin=()=>{
  const User=useRecoilValue(userState);
  const QueryClient=useQueryClient();
  const IsAdmin=Boolean(User?.IsAdmin);
  const IsStaff=IsAdmin||Boolean(User?.IsManager);
  const {pathname,search}=useLocation();
  const Navigate=useNavigate();
  const Tab=new URLSearchParams(search).get("tab")||(pathname==="/admin/dlp"?"moderation":"analytics");
  const SetTab=(Key)=>Navigate(`/admin?tab=${Key}`,{replace:true});

  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);

  const OverviewQuery=useQuery({
    queryKey:["admin-overview"],
    enabled:IsStaff,
    queryFn:async()=>{
      const Res=await axiosFetch.get("/admin/overview");
      return Res.data;
    }
  });

  const ClawsQuery=useQuery({
    queryKey:["admin-claws-pending"],
    enabled:IsAdmin&&Tab==="moderation",
    queryFn:async()=>{
      const Res=await axiosFetch.get("/admin/claws/pending");
      return Res.data;
    }
  });

  const RefreshOverview=()=>QueryClient.invalidateQueries({queryKey:["admin-overview"]});

  const DisputeMutation=useMutation({
    mutationFn:async({DisputeId,Body})=>{
      const Res=await axiosFetch.post(`/admin/disputes/${DisputeId}/resolve`,Body);
      return Res.data;
    },
    onSuccess:(ResData)=>{
      toast.success(`Dispute #${ResData?.Dispute?.DisputeId??""} resolved and escrow settled.`);
      RefreshOverview();
    },
    onError:(Err)=>toast.error(ErrText(Err,"Failed to resolve the Dispute."))
  });

  const DlpMutation=useMutation({
    mutationFn:async({IncidentId,Decision})=>{
      const Res=await axiosFetch.post(`/admin/dlp/${IncidentId}/resolve`,{Decision});
      return Res.data;
    },
    onSuccess:(ResData,Vars)=>{
      toast.success(`Incident #${Vars.IncidentId} marked ${Label(Vars.Decision)}.${ResData?.MessageSynced===false?" Message status was not synced.":""}`);
      RefreshOverview();
    },
    onError:(Err)=>toast.error(ErrText(Err,"Failed to resolve the DLP incident."))
  });

  const ClawMutation=useMutation({
    mutationFn:async({ClawId,Body})=>{
      const Res=await axiosFetch.post(`/admin/claws/${ClawId}/moderate`,Body);
      return Res.data;
    },
    onSuccess:(ResData)=>{
      toast.success(`Claw #${ResData?.Claw?.ClawId??""} is now ${Label(ResData?.Claw?.Status)}.`);
      QueryClient.invalidateQueries({queryKey:["admin-claws-pending"]});
    },
    onError:(Err)=>toast.error(ErrText(Err,"Failed to moderate the Claw."))
  });

  const JobsMutation=useMutation({
    mutationFn:async()=>{
      const Res=await axiosFetch.post("/admin/jobs/run",{});
      return Res.data;
    },
    onSuccess:(ResData)=>{
      toast.success(`Jobs done: ${ResData?.ClearedTally??0} balances cleared, ${ResData?.ReleasedTally??0} deliveries auto-accepted, ${ResData?.LateEngagementsTally??0} late Engagements flagged.`);
      RefreshOverview();
    },
    onError:(Err)=>toast.error(ErrText(Err,"Maintenance jobs failed."))
  });

  const Tabs=useMemo(()=>[
    {Key:"analytics",Name:"Analytics"},
    ...(IsAdmin?[{Key:"disputes",Name:"Disputes"}]:[]),
    {Key:"payouts",Name:"Payouts"},
    ...(IsAdmin?[{Key:"moderation",Name:"Moderation"}]:[])
  ],[IsAdmin]);

  if(!IsStaff){
    return(
      <div className="AdminPage">
        <Empty Title="Staff access required" Copy="This console needs the Admin or Manager role." />
      </div>
    );
  }

  const Overview={Data:OverviewQuery.data,IsLoading:OverviewQuery.isLoading,Error:OverviewQuery.error,OnRetry:OverviewQuery.refetch};
  const Current=Tabs.some((Item)=>Item.Key===Tab)?Tab:"analytics";

  return(
    <div className="AdminPage">
      <header className="AdminHead">
        <div>
          <h1>Staff console</h1>
          <p className="AdminMuted">{IsAdmin?`Admin · scope ${Label(User.StaffRole||"all")}`:"Manager · read-only analytics"}</p>
        </div>
        {IsAdmin&&(
          <button type="button" className="BtnSecondary" disabled={JobsMutation.isLoading} onClick={()=>{if(window.confirm("Run balance clearing, delivery auto-accept and late Engagement jobs now?"))JobsMutation.mutate();}}>
            {JobsMutation.isLoading?"Running jobs...":"Run clearance and SLA jobs"}
          </button>
        )}
      </header>
      {Tabs.length>1&&(
        <nav className="AdminTabs" role="tablist">
          {Tabs.map((Item)=>(
            <button key={Item.Key} type="button" role="tab" aria-selected={Current===Item.Key} className={Current===Item.Key?"AdminTab IsActive":"AdminTab"} onClick={()=>SetTab(Item.Key)}>{Item.Name}</button>
          ))}
        </nav>
      )}
      {Current==="analytics"&&<AnalyticsTab {...Overview} />}
      {Current==="disputes"&&<DisputesTab {...Overview} Mutation={DisputeMutation} />}
      {Current==="payouts"&&<PayoutsTab />}
      {Current==="moderation"&&<ModerationTab Overview={Overview} ClawsQuery={ClawsQuery} ClawMutation={ClawMutation} DlpMutation={DlpMutation} />}
    </div>
  );
};

export default Admin;
