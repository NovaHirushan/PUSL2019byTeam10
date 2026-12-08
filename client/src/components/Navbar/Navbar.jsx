import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useRecoilState } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { LogoutUser, NormalizeUser } from "../../utils/authService";
import "./Navbar.scss";

const ModeKey="PouncersMode";

const Sets={
  Guest:[{To:"/claws",Name:"Claws"},{To:"/hunts",Name:"Hunts"},{To:"/how-it-works",Name:"How it works"},{To:"/for-pouncers",Name:"For Pouncers"},{To:"/teams",Name:"Teams"}],
  Client:[{To:"/claws",Name:"Claws"},{To:"/hunts",Name:"Hunts"},{To:"/my-hunts",Name:"My Hunts"},{To:"/orders",Name:"Engagements"},{To:"/wallet",Name:"Wallet"}],
  Pouncer:[{To:"/hunts",Name:"Hunts"},{To:"/my-claws",Name:"My Claws"},{To:"/hunts?view=proposals",Name:"Proposals"},{To:"/orders",Name:"Engagements"},{To:"/wallet",Name:"Wallet"}],
  Admin:[{To:"/admin?tab=moderation",Name:"Moderation"},{To:"/admin?tab=disputes",Name:"Disputes"},{To:"/admin/dlp",Name:"DLP queue"}],
  Manager:[{To:"/analytics",Name:"Analytics"},{To:"/admin?tab=payouts",Name:"Payouts"},{To:"/admin?tab=analytics",Name:"Reports"}],
};

const ReadMode=()=>{
  try{return localStorage.getItem(ModeKey);}catch{return null;}
};

const SaveMode=(Mode)=>{
  try{localStorage.setItem(ModeKey,Mode);}catch{return;}
};

const PickMode=(User,Stored)=>{
  if(User.IsClient&&User.IsPouncer)return Stored==="Pouncer"?"Pouncer":"Client";
  return User.IsPouncer?"Pouncer":"Client";
};

const BuildLinks=(User,Mode)=>{
  if(!User)return Sets.Guest;
  if(User.IsAdmin||User.IsManager)return [...(User.IsAdmin?Sets.Admin:[]),...(User.IsManager?Sets.Manager:[])].slice(0,5);
  return Sets[Mode];
};

const MatchScore=(To,Path,Query)=>{
  const [LinkPath,LinkSearch=""]=To.split("?");
  if(Path!==LinkPath&&!Path.startsWith(`${LinkPath}/`))return -1;
  const Wanted=[...new URLSearchParams(LinkSearch)];
  if(!Wanted.every(([Key,Val])=>Query.get(Key)===Val))return -1;
  return LinkPath.length+Wanted.length*1000;
};

const ActiveTo=(Links,Path,Search)=>{
  const Query=new URLSearchParams(Search);
  let Best=null,Top=-1;
  Links.forEach(({To})=>{
    const Score=MatchScore(To,Path,Query);
    if(Score>Top){Top=Score;Best=To;}
  });
  return Best;
};

const Initials=(Name)=>String(Name||"").trim().split(/\s+/).slice(0,2).map((Part)=>Part[0]?.toUpperCase()||"").join("")||"P";

const Navbar=()=>{
  const [StoredUser,SetUser]=useRecoilState(userState);
  const [Mode,SetMode]=useState(ReadMode);
  const [MenuOpen,SetMenuOpen]=useState(false);
  const [SheetOpen,SetSheetOpen]=useState(false);
  const [Scrolled,SetScrolled]=useState(false);
  const [LogoVisible,SetLogoVisible]=useState(true);
  const MenuRef=useRef(null);
  const MenuBtnRef=useRef(null);
  const SheetRef=useRef(null);
  const SheetBtnRef=useRef(null);
  const MenuId=useId();
  const SheetId=useId();
  const {pathname,search}=useLocation();
  const Navigate=useNavigate();
  const User=NormalizeUser(StoredUser);
  const Staff=Boolean(User?.IsAdmin||User?.IsManager);
  const ActiveMode=User?PickMode(User,Mode):"Client";
  const Links=BuildLinks(User,ActiveMode);
  const Current=ActiveTo(Links,pathname,search);
  const Other=ActiveMode==="Pouncer"?"Client":"Pouncer";
  const CanSwitch=Boolean(User&&!Staff&&User.IsClient&&User.IsPouncer);
  const CanApply=Boolean(User&&!Staff&&User.IsClient&&!User.IsPouncer);
  useEffect(()=>{
    SetMenuOpen(false);
    SetSheetOpen(false);
  },[pathname,search]);
  useEffect(()=>{
    const Sync=()=>SetScrolled(window.scrollY>0);
    Sync();
    window.addEventListener("scroll",Sync,{passive:true});
    return()=>window.removeEventListener("scroll",Sync);
  },[]);
  useEffect(()=>{
    if(!MenuOpen)return;
    const HandleClick=(Event)=>{
      if(MenuRef.current&&!MenuRef.current.contains(Event.target))SetMenuOpen(false);
    };
    const HandleKey=(Event)=>{
      if(Event.key!=="Escape")return;
      SetMenuOpen(false);
      MenuBtnRef.current?.focus();
    };
    document.addEventListener("mousedown",HandleClick);
    document.addEventListener("keydown",HandleKey);
    return()=>{
      document.removeEventListener("mousedown",HandleClick);
      document.removeEventListener("keydown",HandleKey);
    };
  },[MenuOpen]);
  useEffect(()=>{
    if(!SheetOpen)return;
    const Wide=window.matchMedia("(min-width: 901px)");
    const Close=()=>{if(Wide.matches)SetSheetOpen(false);};
    const HandleKey=(Event)=>{
      if(Event.key!=="Escape")return;
      SetSheetOpen(false);
      SheetBtnRef.current?.focus();
    };
    const Prior=document.body.style.overflow;
    document.body.style.overflow="hidden";
    SheetRef.current?.querySelector("a,button")?.focus();
    document.addEventListener("keydown",HandleKey);
    Wide.addEventListener?.("change",Close);
    return()=>{
      document.body.style.overflow=Prior;
      document.removeEventListener("keydown",HandleKey);
      Wide.removeEventListener?.("change",Close);
    };
  },[SheetOpen]);
  const HandleSwitch=()=>{
    SaveMode(Other);
    SetMode(Other);
    SetMenuOpen(false);
    SetSheetOpen(false);
    Navigate(Sets[Other][0].To);
  };
  const HandleLogout=async()=>{
    try{
      await LogoutUser();
      toast.success("Signed out.");
    }catch(Err){
      toast.error(Err.CleanMessage||"Signed out on this device only.");
    }finally{
      SetUser(null);
      SetMenuOpen(false);
      SetSheetOpen(false);
      Navigate("/");
    }
  };
  const LinkList=(Variant)=>Links.map(({To,Name})=>(
    <Link key={To} to={To} className={`${Variant}${Current===To?" Active":""}`} aria-current={Current===To?"page":undefined}>{Name}</Link>
  ));
  const AccountItems=(Variant)=>(
    <>
      {!Staff&&<Link className={Variant} to={ActiveMode==="Pouncer"?"/my-claws":"/my-hunts"}>Profile</Link>}
      {CanSwitch&&<button type="button" className={Variant} onClick={HandleSwitch}>Switch to {Other}</button>}
      {CanApply&&<Link className={Variant} to="/for-pouncers">Switch to Pouncer</Link>}
      <Link className={Variant} to="/messages">Messages</Link>
      {!Staff&&<Link className={Variant} to="/wallet">Settings</Link>}
      <button type="button" className={Variant} onClick={HandleLogout}>Sign out</button>
    </>
  );
  return(
    <header className={`Navbar${Scrolled||SheetOpen?" Scrolled":""}`}>
      <div className="NavInner">
        <Link to="/" className="Brand" aria-label="Pouncers home">
          {LogoVisible?<img src="/media/logo.png" alt="Pouncers" height={42} decoding="async" onError={()=>SetLogoVisible(false)} />:<span>Pouncers</span>}
        </Link>
        <nav className="NavLinks" aria-label="Primary">{LinkList("NavLink")}</nav>
        {!User?(
          <div className="NavActions">
            <Link to="/login" className="NavLink">Sign in</Link>
            <Link to="/hunts/new" className="BtnPrimary">Post a Hunt</Link>
          </div>
        ):(
          <div className="NavActions" ref={MenuRef}>
            <button ref={MenuBtnRef} type="button" className="Avatar" aria-expanded={MenuOpen} aria-controls={MenuId} aria-label={`Account menu for ${User.DisplayName||"your account"}`} onClick={()=>SetMenuOpen((Prev)=>!Prev)}>
              <span aria-hidden="true">{Initials(User.DisplayName)}</span>
            </button>
            <div id={MenuId} className="AccountMenu Popover" hidden={!MenuOpen}>
              <div className="MenuHead">
                <strong>{User.DisplayName||"Your account"}</strong>
                <small>{Staff?User.Roles.filter((Role)=>Role==="Admin"||Role==="Manager").join(" / "):ActiveMode}</small>
              </div>
              {AccountItems("MenuItem")}
            </div>
          </div>
        )}
        <button ref={SheetBtnRef} type="button" className="SheetBtn" aria-expanded={SheetOpen} aria-controls={SheetId} aria-label={SheetOpen?"Close menu":"Open menu"} onClick={()=>SetSheetOpen((Prev)=>!Prev)}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" focusable="false">
            {SheetOpen?<path d="M5 5l10 10M15 5L5 15" />:<path d="M3 6h14M3 10h14M3 14h14" />}
          </svg>
        </button>
      </div>
      <div id={SheetId} ref={SheetRef} className="Sheet" hidden={!SheetOpen}>
        <nav className="SheetLinks" aria-label="Primary">{LinkList("SheetLink")}</nav>
        <div className="SheetFoot">
          {!User?(
            <>
              <Link to="/hunts/new" className="BtnPrimary">Post a Hunt</Link>
              <Link to="/login" className="SheetLink">Sign in</Link>
            </>
          ):(
            <>
              <p className="SheetWho">{User.DisplayName||"Your account"}</p>
              {AccountItems("SheetLink")}
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
