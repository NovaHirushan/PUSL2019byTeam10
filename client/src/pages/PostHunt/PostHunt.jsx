import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { axiosFetch } from "../../utils";
import "./PostHunt.scss";

const MoneyPattern=/^\d{1,10}(\.\d{1,2})?$/;
const MaxBriefBytes=25*1024*1024;
const DayMs=86400000;
const Blank={DomainCode:"",CategoryCode:"",Title:"",Description:"",Requirements:"",SkillIds:"",BudgetLabor:"",CloudComputeBudget:"0",DeadlineDate:"",PositionsNeeded:"1",NdaRequired:false};

const Flatten=(Nodes,Depth=0)=>(Array.isArray(Nodes)?Nodes:[]).flatMap((Node)=>[{...Node,Indent:Depth},...Flatten(Node.Children,Depth+1)]);
const UtcDay=(Offset=0)=>new Date(Date.now()+Offset*DayMs).toISOString().slice(0,10);
const ErrorText=(Err,Fallback)=>Err?.CleanMessage||Err?.message||Fallback;

const Validate=(Form,CategoryId,BriefFile)=>{
  const Errors={};
  const Title=Form.Title.trim();
  const Description=Form.Description.trim();
  const Requirements=Form.Requirements.split("\n").map((Line)=>Line.trim()).filter(Boolean);
  const SkillParts=Form.SkillIds.split(",").map((Part)=>Part.trim()).filter(Boolean);
  const SkillIds=SkillParts.map(Number);
  const Positions=Number(Form.PositionsNeeded);
  if(!Form.DomainCode)Errors.DomainCode="Pick a domain.";
  else if(!CategoryId)Errors.CategoryCode="Pick a category.";
  if(Title.length<8||Title.length>150)Errors.Title="Use 8 to 150 characters.";
  if(Description.length<30||Description.length>3000)Errors.Description="Use 30 to 3,000 characters.";
  if(Requirements.length<1||Requirements.length>25)Errors.Requirements="Add 1 to 25 requirements, one per line.";
  else if(Requirements.some((Line)=>Line.length<5||Line.length>500))Errors.Requirements="Keep each requirement between 5 and 500 characters.";
  if(SkillParts.length<1||SkillParts.length>15)Errors.SkillIds="Enter 1 to 15 skill IDs, separated by commas.";
  else if(SkillIds.some((Id)=>!Number.isInteger(Id)||Id<1||Id>2147483647))Errors.SkillIds="Use whole numbers above 0 for skill IDs.";
  else if(new Set(SkillIds).size!==SkillIds.length)Errors.SkillIds="Remove the repeated skill ID.";
  if(!MoneyPattern.test(Form.BudgetLabor.trim())||Number(Form.BudgetLabor)<=0)Errors.BudgetLabor="Enter a budget above $0, up to 2 decimals.";
  if(!MoneyPattern.test(Form.CloudComputeBudget.trim()))Errors.CloudComputeBudget="Enter $0 or more, up to 2 decimals.";
  if(!Number.isInteger(Positions)||Positions<1||Positions>20)Errors.PositionsNeeded="Choose 1 to 20 open seats.";
  if(!/^\d{4}-\d{2}-\d{2}$/.test(Form.DeadlineDate))Errors.DeadlineDate="Pick a deadline.";
  else if(Form.DeadlineDate<UtcDay()||Form.DeadlineDate>UtcDay(730))Errors.DeadlineDate="Pick a date between today and 2 years from now.";
  if(BriefFile&&BriefFile.size>MaxBriefBytes)Errors.Brief="Choose a file of 25 MB or less.";
  if(BriefFile&&BriefFile.size===0)Errors.Brief="This file is empty. Choose another.";
  return{Errors,Payload:{
    CategoryId,Title,Description,
    BudgetLabor:Number(Form.BudgetLabor),
    CloudComputeBudget:Number(Form.CloudComputeBudget),
    PositionsNeeded:Positions,
    NdaRequired:Form.NdaRequired,
    DeadlineDate:Form.DeadlineDate,
    Requirements:Requirements.map((RequirementText)=>({RequirementText,IsMandatory:true})),
    Skills:SkillIds.map((SkillId)=>({SkillId,Importance:"required"}))
  }};
};

const PostHunt=()=>{
  const User=useRecoilValue(userState);
  const IsClient=Boolean(User?.IsClient||User?.Roles?.includes("Client"));
  const Navigate=useNavigate();
  const QueryClient=useQueryClient();
  const [Form,SetForm]=useState(Blank);
  const [BriefFile,SetBriefFile]=useState(null);
  const [Errors,SetErrors]=useState({});
  const [SubmitError,SetSubmitError]=useState("");
  const [Step,SetStep]=useState("");
  const FileRef=useRef(null);
  const FormRef=useRef(null);

  useEffect(()=>{window.scrollTo(0,0);},[]);

  const TaxonomyQuery=useQuery({
    queryKey:["taxonomy"],
    queryFn:async()=>{
      const {data}=await axiosFetch.get("/taxonomy");
      return data;
    },
    staleTime:5*60*1000,
    enabled:IsClient
  });

  const Domains=useMemo(()=>(Array.isArray(TaxonomyQuery.data?.Domains)?TaxonomyQuery.data.Domains:[]),[TaxonomyQuery.data]);
  const Domain=Domains.find((Node)=>Node.Code===Form.DomainCode)||null;
  const Categories=useMemo(()=>Flatten(Domain?.Children),[Domain]);
  const Category=Categories.find((Node)=>Node.Code===Form.CategoryCode)||null;
  const CategoryId=Categories.length?Category?.CategoryId||null:Domain?.CategoryId||null;

  const PublishMutation=useMutation({
    mutationFn:async(Payload)=>{
      SetStep("Publishing Hunt...");
      const {data}=await axiosFetch.post("/hunts",Payload);
      const ProjectId=data?.Hunt?.ProjectId;
      if(!ProjectId)throw new Error("The server did not return the new Hunt.");
      let BriefError="";
      if(BriefFile){
        try{
          SetStep("Uploading brief...");
          const Body=new FormData();
          Body.append("File",BriefFile);
          const Upload=await axiosFetch.post("/engagements/files/upload",Body,{headers:{"Content-Type":"multipart/form-data"}});
          const FileId=Upload.data?.FileAsset?.FileId;
          if(!FileId)throw new Error("The upload did not return a file id.");
          SetStep("Attaching brief...");
          await axiosFetch.post(`/hunts/${ProjectId}/attachments`,{FileId,AttachmentKind:"brief"});
        }catch(Err){
          BriefError=ErrorText(Err,"Something went wrong on our side. Try again in a moment.");
        }
      }
      return{ProjectId,BriefError};
    },
    onSuccess:({ProjectId,BriefError})=>{
      QueryClient.invalidateQueries({queryKey:["hunts"]});
      if(BriefError)toast.error(`Hunt published, but the brief didn't attach. ${BriefError}`);
      else toast.success("Hunt published. Pouncers can now send proposals.");
      Navigate(`/hunts/${ProjectId}`);
    },
    onError:(Err)=>SetSubmitError(ErrorText(Err,"Something went wrong on our side. Try again in a moment.")),
    onSettled:()=>SetStep("")
  });
  const Submitting=PublishMutation.isLoading;

  const Change=(Name,Value)=>{
    SetForm((Prev)=>({...Prev,[Name]:Value,...(Name==="DomainCode"?{CategoryCode:""}:{})}));
    if(Errors[Name])SetErrors((Prev)=>({...Prev,[Name]:undefined}));
  };
  const HandleInput=(Event)=>{
    const {name,value,type,checked}=Event.target;
    Change(name,type==="checkbox"?checked:value);
  };
  const HandleFile=(Event)=>{
    SetBriefFile(Event.target.files?.[0]||null);
    SetErrors((Prev)=>({...Prev,Brief:undefined}));
  };
  const ClearFile=()=>{
    SetBriefFile(null);
    if(FileRef.current)FileRef.current.value="";
  };
  const HandleSubmit=(Event)=>{
    Event.preventDefault();
    if(Submitting)return;
    SetSubmitError("");
    const {Errors:Found,Payload}=Validate(Form,CategoryId,BriefFile);
    SetErrors(Found);
    const FirstKey=Object.keys(Found)[0];
    if(FirstKey){
      FormRef.current?.querySelector(`[data-field="${FirstKey}"]`)?.focus();
      return;
    }
    PublishMutation.mutate(Payload);
  };

  const FieldProps=(Name)=>({
    id:`Hunt${Name}`,name:Name,"data-field":Name,
    "aria-invalid":Errors[Name]?"true":undefined,
    "aria-describedby":Errors[Name]?`Hunt${Name}Error`:undefined,
    disabled:Submitting
  });
  const FieldError=(Name)=>(Errors[Name]?<span id={`Hunt${Name}Error`} className="Error">{Errors[Name]}</span>:null);

  if(!IsClient)return(
    <div className="PageShell PostHunt">
      <div className="EmptyState">
        <h3>Only clients post Hunts.</h3>
        <p>Your account doesn't have the Client role. Send a proposal on an open Hunt instead.</p>
        <Link to="/hunts" className="BtnSecondary">Browse open Hunts</Link>
      </div>
    </div>
  );

  return(
    <div className="PageShell PostHunt">
      <header className="PostHead">
        <Link to="/my-hunts" className="BtnText">Back to My Hunts</Link>
        <h1>Post a Hunt</h1>
        <p>Good briefs get better proposals. Five minutes here saves a week later.</p>
      </header>

      {TaxonomyQuery.isError?(
        <div className="PostAlert" role="alert">
          <p>{ErrorText(TaxonomyQuery.error,"Domain filters didn't load. Try again in a moment.")}</p>
          <button type="button" className="BtnSecondary" onClick={()=>TaxonomyQuery.refetch()} disabled={TaxonomyQuery.isFetching}>{TaxonomyQuery.isFetching?"Retrying...":"Retry"}</button>
        </div>
      ):null}

      <form ref={FormRef} className="PostForm" onSubmit={HandleSubmit} noValidate aria-busy={Submitting}>
        <section className="Card PostSection" aria-labelledby="PostScope">
          <h2 id="PostScope">Scope</h2>
          <div className="PostGrid">
            <div className="Field">
              <label htmlFor="HuntDomainCode">Domain</label>
              {TaxonomyQuery.isLoading?<span className="Skeleton PostSkeleton" aria-label="Loading domains" />:(
                <select {...FieldProps("DomainCode")} className="Select" value={Form.DomainCode} onChange={HandleInput} disabled={Submitting||!Domains.length}>
                  <option value="">Pick a domain</option>
                  {Domains.map((Node)=><option key={Node.CategoryId} value={Node.Code}>{Node.Name}</option>)}
                </select>
              )}
              {FieldError("DomainCode")}
            </div>
            <div className="Field">
              <label htmlFor="HuntCategoryCode">Category</label>
              {TaxonomyQuery.isLoading?<span className="Skeleton PostSkeleton" aria-label="Loading categories" />:(
                <select {...FieldProps("CategoryCode")} className="Select" value={Form.CategoryCode} onChange={HandleInput} disabled={Submitting||!Domain||!Categories.length}>
                  <option value="">{!Domain?"Pick a domain first":Categories.length?"Pick a category":`${Domain.Name} has no sub-categories`}</option>
                  {Categories.map((Node)=><option key={Node.CategoryId} value={Node.Code}>{`${"  ".repeat(Node.Indent)}${Node.Name}`}</option>)}
                </select>
              )}
              {FieldError("CategoryCode")}
            </div>
            <div className="Field Wide">
              <label htmlFor="HuntTitle">Title</label>
              <input {...FieldProps("Title")} className="Input" type="text" maxLength={150} placeholder="Fine-tune a retrieval model for legal contract search" value={Form.Title} onChange={HandleInput} />
              <span className="Caption">What should exist when this is done?</span>
              {FieldError("Title")}
            </div>
            <div className="Field Wide">
              <label htmlFor="HuntDescription">Description</label>
              <textarea {...FieldProps("Description")} className="Input" rows={6} maxLength={3000} placeholder="Datasets, evaluation metrics, latency targets and deliverables." value={Form.Description} onChange={HandleInput} />
              <span className="Caption">{Form.Description.trim().length} / 3000</span>
              {FieldError("Description")}
            </div>
            <div className="Field Wide">
              <label htmlFor="HuntRequirements">Requirements</label>
              <textarea {...FieldProps("Requirements")} className="Input" rows={4} placeholder={"F1 score of 0.9 on the holdout set\nServes 50 requests per second on one GPU"} value={Form.Requirements} onChange={HandleInput} />
              <span className="Caption">One measurable outcome per line.</span>
              {FieldError("Requirements")}
            </div>
            <div className="Field Wide">
              <label htmlFor="HuntSkillIds">Skill IDs, separated by commas</label>
              <input {...FieldProps("SkillIds")} className="Input" type="text" inputMode="numeric" placeholder="3, 7, 12" value={Form.SkillIds} onChange={HandleInput} />
              {FieldError("SkillIds")}
            </div>
          </div>
        </section>

        <section className="Card PostSection" aria-labelledby="PostTerms">
          <h2 id="PostTerms">Budget and timeline</h2>
          <div className="PostGrid">
            <div className="Field">
              <label htmlFor="HuntBudgetLabor">Labor budget (USD)</label>
              <input {...FieldProps("BudgetLabor")} className="Input" type="text" inputMode="decimal" placeholder="1200" value={Form.BudgetLabor} onChange={HandleInput} />
              <span className="Caption">Labor only. Compute is budgeted separately.</span>
              {FieldError("BudgetLabor")}
            </div>
            <div className="Field">
              <label htmlFor="HuntCloudComputeBudget">Compute budget (USD)</label>
              <input {...FieldProps("CloudComputeBudget")} className="Input" type="text" inputMode="decimal" value={Form.CloudComputeBudget} onChange={HandleInput} />
              <span className="Caption">Compute passes through with no fee.</span>
              {FieldError("CloudComputeBudget")}
            </div>
            <div className="Field">
              <label htmlFor="HuntDeadlineDate">Deadline</label>
              <input {...FieldProps("DeadlineDate")} className="Input" type="date" min={UtcDay()} max={UtcDay(730)} value={Form.DeadlineDate} onChange={HandleInput} />
              {FieldError("DeadlineDate")}
            </div>
            <div className="Field">
              <label htmlFor="HuntPositionsNeeded">Open seats</label>
              <input {...FieldProps("PositionsNeeded")} className="Input" type="number" min={1} max={20} step={1} value={Form.PositionsNeeded} onChange={HandleInput} />
              {FieldError("PositionsNeeded")}
            </div>
            <label className="PostCheck Wide" htmlFor="HuntNdaRequired">
              <input {...FieldProps("NdaRequired")} type="checkbox" checked={Form.NdaRequired} onChange={HandleInput} />
              <span>Require an NDA. <span className="Caption">Confidential or regulated data requires an NDA before work starts.</span></span>
            </label>
          </div>
        </section>

        <section className="Card PostSection" aria-labelledby="PostBrief">
          <h2 id="PostBrief">Brief <span className="Caption">Optional</span></h2>
          <div className="Field">
            <label htmlFor="HuntBrief">Attach a brief, up to 25 MB</label>
            <input ref={FileRef} {...FieldProps("Brief")} className="PostFile" type="file" onChange={HandleFile} />
            {BriefFile?(
              <div className="PostFileRow">
                <span>{BriefFile.name}, {(BriefFile.size/1024/1024).toFixed(2)} MB</span>
                <button type="button" className="BtnText" onClick={ClearFile} disabled={Submitting}>Remove</button>
              </div>
            ):null}
            {FieldError("Brief")}
          </div>
        </section>

        {SubmitError?(
          <div className="PostAlert" role="alert">
            <p>{SubmitError}</p>
            <button type="submit" className="BtnSecondary" disabled={Submitting}>Retry</button>
          </div>
        ):null}

        <div className="PostActions">
          <span className="Caption" role="status" aria-live="polite">{Step}</span>
          <Link to="/my-hunts" className="BtnSecondary">Cancel</Link>
          <button type="submit" className="BtnPrimary" disabled={Submitting||TaxonomyQuery.isLoading}>{Submitting?"Publishing...":"Publish Hunt"}</button>
        </div>
      </form>
    </div>
  );
};

export default PostHunt;
