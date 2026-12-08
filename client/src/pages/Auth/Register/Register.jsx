import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useSetRecoilState } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../../atoms";
import { RegisterUser } from "../../../utils/authService";
import { MapFieldErrors, ResolveRedirect } from "../Login/Login";
import PasswordField from "../../../components/ui/PasswordField";
import "../Login/Login.scss";
import "./Register.scss";

const EmailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const Fields=["DisplayName","Email","Password","CountryCode"];
const Roles=[
  {Value:"Client",Title:"Client",Copy:"Order Claws and post Hunts. Funds held in escrow."},
  {Value:"Pouncer",Title:"Pouncer",Copy:"Sell Claws and send Proposals on Hunts."},
  {Value:"Both",Title:"Both",Copy:"Hire for some work, deliver on the rest."}
];

const Register=()=>{
  const Navigate=useNavigate();
  const Location=useLocation();
  const [Params]=useSearchParams();
  const Target=ResolveRedirect(Params,Location.state);
  const SetUser=useSetRecoilState(userState);
  const [Loading,SetLoading]=useState(false);
  const [Errors,SetErrors]=useState({});
  const [ApiError,SetApiError]=useState(null);
  const [FormInput,SetFormInput]=useState({DisplayName:"",Email:"",Password:"",CountryCode:"US",Role:Params.get("role")==="pouncer"?"Pouncer":"Client",AnalyticsConsent:false,MarketingConsent:false});
  useEffect(()=>{window.scrollTo(0,0);},[]);
  const HandleChange=(Event)=>{
    const {name,value,type,checked}=Event.target;
    SetFormInput((Prev)=>({...Prev,[name]:type==="checkbox"?checked:value}));
    SetErrors((Prev)=>({...Prev,[name]:null}));
  };
  const Validate=()=>{
    const Next={};
    const Name=FormInput.DisplayName.trim();
    if(Name.length<2||Name.length>80)Next.DisplayName="Use 2 to 80 characters.";
    if(!EmailPattern.test(FormInput.Email.trim()))Next.Email="Enter a valid email address.";
    if(FormInput.Password.length<8||FormInput.Password.length>72)Next.Password="Use 8 to 72 characters.";
    else if(!/[A-Za-z]/.test(FormInput.Password)||!/\d/.test(FormInput.Password))Next.Password="Include at least one letter and one digit.";
    if(!/^[A-Za-z]{2}$/.test(FormInput.CountryCode.trim()))Next.CountryCode="Use a 2-letter ISO code, such as US or GB.";
    SetErrors(Next);
    return Object.keys(Next).length===0;
  };
  const HandleSubmit=async(Event)=>{
    Event.preventDefault();
    if(Loading||!Validate())return;
    SetLoading(true);
    SetApiError(null);
    try{
      const Data=await RegisterUser({...FormInput,Email:FormInput.Email.trim(),DisplayName:FormInput.DisplayName.trim(),CountryCode:FormInput.CountryCode.trim()});
      SetUser(Data.User);
      toast.success(FormInput.Role==="Client"?"Account created. Welcome to Pouncers.":"Account created. Your Pouncer profile is activated after Admin review.");
      Navigate(Target,{replace:true});
    }catch(Err){
      SetErrors(MapFieldErrors(Err.Details,Fields));
      SetApiError(Err.CleanMessage||Err.message||"Registration failed. Try again.");
    }finally{
      SetLoading(false);
    }
  };
  const FieldProps=(Name)=>({id:Name,name:Name,className:"Input",value:FormInput[Name],onChange:HandleChange,disabled:Loading,"aria-invalid":Boolean(Errors[Name]),"aria-describedby":Errors[Name]?`${Name}Error`:undefined});
  const ErrorFor=(Name)=>Errors[Name]&&<span id={`${Name}Error`} className="Error">{Errors[Name]}</span>;
  const LoginLink=Target==="/"?"/login":`/login?redirect=${encodeURIComponent(Target)}`;
  return(
    <div className="Auth">
      <form className="Card AuthCard Register" onSubmit={HandleSubmit} noValidate aria-busy={Loading}>
        <Link to="/" className="AuthLogo" aria-label="Pouncers home"><img src="/media/logo.png" alt="Pouncers" height={48} decoding="async" /></Link>
        <div className="AuthHead">
          <h1>Create your account</h1>
          <p>Hire AI engineers, deliver AI work, or both. 5% trust fee; compute passes through with no fee.</p>
        </div>
        {ApiError&&<div className="Alert" role="alert">{ApiError}</div>}
        <fieldset className="RolePick" disabled={Loading}>
          <legend>How will you use Pouncers?</legend>
          <div className="RoleGrid">
            {Roles.map((R)=>(
              <label key={R.Value} className={`RoleOption${FormInput.Role===R.Value?" Selected":""}`}>
                <input type="radio" name="Role" value={R.Value} checked={FormInput.Role===R.Value} onChange={HandleChange} />
                <strong>{R.Title}</strong>
                <span>{R.Copy}</span>
              </label>
            ))}
          </div>
          {FormInput.Role!=="Client"&&<div className="Alert Info">Every account can hire. Pouncer access is granted by an Admin after a profile review.</div>}
        </fieldset>
        <div className="Field">
          <label htmlFor="DisplayName">Display name</label>
          <input {...FieldProps("DisplayName")} type="text" autoComplete="name" placeholder="Alan Turing" />
          {ErrorFor("DisplayName")}
        </div>
        <div className="Field">
          <label htmlFor="Email">Email</label>
          <input {...FieldProps("Email")} type="email" autoComplete="email" placeholder="you@domain.com" />
          {ErrorFor("Email")}
        </div>
        <div className="AuthRow">
          <div className="Field">
            <label htmlFor="Password">Password</label>
            <PasswordField {...FieldProps("Password")} autoComplete="new-password" placeholder="8+ characters, a letter and a digit" />
            {ErrorFor("Password")}
          </div>
          <div className="Field Country">
            <label htmlFor="CountryCode">Country</label>
            <input {...FieldProps("CountryCode")} type="text" maxLength={2} autoComplete="country" placeholder="US" />
            {ErrorFor("CountryCode")}
          </div>
        </div>
        <div className="Consents">
          <label><input name="AnalyticsConsent" type="checkbox" checked={FormInput.AnalyticsConsent} onChange={HandleChange} disabled={Loading} />Share anonymized usage data</label>
          <label><input name="MarketingConsent" type="checkbox" checked={FormInput.MarketingConsent} onChange={HandleChange} disabled={Loading} />Send me product updates by email</label>
        </div>
        <button type="submit" className="BtnPrimary AuthSubmit" disabled={Loading}>{Loading?"Creating account...":"Create account"}</button>
        <p className="AuthFoot">Already have an account? <Link to={LoginLink}>Sign in</Link></p>
      </form>
    </div>
  );
};

export default Register;
