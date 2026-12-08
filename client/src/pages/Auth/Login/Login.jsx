import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useSetRecoilState } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../../atoms";
import { LoginUser } from "../../../utils/authService";
import PasswordField from "../../../components/ui/PasswordField";
import "./Login.scss";

const EmailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ResolveRedirect=(Params,State)=>{
  const Raw=Params.get("redirect")||State?.from||"/";
  return typeof Raw==="string"&&Raw.startsWith("/")&&!Raw.startsWith("//")&&!Raw.startsWith("/login")&&!Raw.startsWith("/register")?Raw:"/";
};

export const MapFieldErrors=(Details,Known)=>Object.fromEntries((Details||[]).filter(({Field})=>Known.includes(Field)).map(({Field,Message})=>[Field,Message]));

const Login=()=>{
  const [FormInput,SetFormInput]=useState({Email:"",Password:""});
  const [Errors,SetErrors]=useState({});
  const [ApiError,SetApiError]=useState(null);
  const [Loading,SetLoading]=useState(false);
  const SetUser=useSetRecoilState(userState);
  const Navigate=useNavigate();
  const Location=useLocation();
  const [Params]=useSearchParams();
  const Target=ResolveRedirect(Params,Location.state);
  useEffect(()=>{window.scrollTo(0,0);},[]);
  const HandleChange=(Event)=>{
    const {name,value}=Event.target;
    SetFormInput((Prev)=>({...Prev,[name]:value}));
    SetErrors((Prev)=>({...Prev,[name]:null}));
  };
  const Validate=()=>{
    const Next={};
    if(!FormInput.Email.trim())Next.Email="Enter your email address.";
    else if(!EmailPattern.test(FormInput.Email.trim())&&!FormInput.Email.includes("'"))Next.Email="Enter a valid email address.";
    if(!FormInput.Password)Next.Password="Enter your password.";
    SetErrors(Next);
    return Object.keys(Next).length===0;
  };
  const HandleSubmit=async(Event)=>{
    Event.preventDefault();
    if(Loading||!Validate())return;
    SetLoading(true);
    SetApiError(null);
    try{
      const Data=await LoginUser(FormInput.Email.trim(),FormInput.Password);
      SetUser(Data.User);
      toast.success(`Welcome back, ${Data.User.DisplayName}.`);
      Navigate(Target,{replace:true});
    }catch(Err){
      SetErrors(MapFieldErrors(Err.Details,["Email","Password"]));
      SetApiError(Err.CleanMessage||Err.message||"Sign in failed. Try again.");
    }finally{
      SetLoading(false);
    }
  };
  const RegisterLink=Target==="/"?"/register":`/register?redirect=${encodeURIComponent(Target)}`;
  return(
    <div className="Auth">
      <form className="Card AuthCard" onSubmit={HandleSubmit} noValidate aria-busy={Loading}>
        <Link to="/" className="AuthLogo" aria-label="Pouncers home"><img src="/media/logo.png" alt="Pouncers" height={48} decoding="async" /></Link>
        <div className="AuthHead">
          <h1>Sign in</h1>
          <p>Manage your Claws, Hunts and Engagements. Funds held in escrow until you approve.</p>
        </div>
        {ApiError&&<div className="Alert" role="alert">{ApiError}</div>}
        <div className="Field">
          <label htmlFor="Email">Email</label>
          <input id="Email" name="Email" type="email" autoComplete="email" className="Input" placeholder="you@domain.com" value={FormInput.Email} onChange={HandleChange} aria-invalid={Boolean(Errors.Email)} aria-describedby={Errors.Email?"EmailError":undefined} disabled={Loading} />
          {Errors.Email&&<span id="EmailError" className="Error">{Errors.Email}</span>}
        </div>
        <div className="Field">
          <label htmlFor="Password">Password</label>
          <PasswordField id="Password" name="Password" autoComplete="current-password" value={FormInput.Password} onChange={HandleChange} aria-invalid={Boolean(Errors.Password)} aria-describedby={Errors.Password?"PasswordError":undefined} disabled={Loading} />
          {Errors.Password&&<span id="PasswordError" className="Error">{Errors.Password}</span>}
        </div>
        <button className="BtnPrimary AuthSubmit" disabled={Loading} type="submit">{Loading?"Signing in...":"Sign in"}</button>
        <p className="AuthFoot">New to Pouncers? <Link to={RegisterLink}>Create an account</Link></p>
      </form>
    </div>
  );
};

export default Login;
