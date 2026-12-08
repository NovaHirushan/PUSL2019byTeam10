import { lazy, Suspense, useEffect } from "react";
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation, useParams } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import { RecoilRoot, useSetRecoilState } from "recoil";
import { Navbar, PrivateRoute } from "./components";
import PageLoader, { PageHold } from "./components/ui/PageLoader";
import BackToTop from "./components/ui/BackToTop";
import NiceTryModal from "./components/ui/NiceTryModal";
import userAtom from "./atoms/userAtom";
import { ClearSession, FetchCurrentUser } from "./utils/authService";
import { SessionExpiredEvent, TokenKey } from "./utils/axiosFetch";
import Footer from "./pages/Footer/Footer";
import "./App.scss";

const Home=lazy(()=>import("./pages/Home/Home"));
const ClawDetail=lazy(()=>import("./pages/ClawDetail/ClawDetail"));
const Claws=lazy(()=>import("./pages/Claws/Claws"));
const MyClaws=lazy(()=>import("./pages/MyClaws/MyClaws"));
const NewClaw=lazy(()=>import("./pages/NewClaw/NewClaw"));
const Engagements=lazy(()=>import("./pages/Engagements/Engagements"));
const Message=lazy(()=>import("./pages/Message/Message"));
const Messages=lazy(()=>import("./pages/Messages/Messages"));
const Login=lazy(()=>import("./pages/Auth/Login/Login"));
const Register=lazy(()=>import("./pages/Auth/Register/Register"));
const Success=lazy(()=>import("./pages/Success/Success"));
const NotFound=lazy(()=>import("./pages/NotFound/NotFound"));
const Hunts=lazy(()=>import("./pages/Hunts/Hunts"));
const HuntDetail=lazy(()=>import("./pages/HuntDetail/HuntDetail"));
const PostHunt=lazy(()=>import("./pages/PostHunt/PostHunt"));
const EngagementDetail=lazy(()=>import("./pages/EngagementDetail/EngagementDetail"));
const Wallet=lazy(()=>import("./pages/Wallet/Wallet"));
const Admin=lazy(()=>import("./pages/Admin/Admin"));
const InfoPage=lazy(()=>import("./pages/Info/InfoPage"));
const HowItWorks=lazy(()=>import("./pages/Guide/Guide").then((Mod)=>({default:Mod.HowItWorks})));
const ForPouncers=lazy(()=>import("./pages/Guide/Guide").then((Mod)=>({default:Mod.ForPouncers})));
const Teams=lazy(()=>import("./pages/Guide/Guide").then((Mod)=>({default:Mod.Teams})));

const QueryClientInstance=new QueryClient();

const Layout=()=>(
  <QueryClientProvider client={QueryClientInstance}>
    <PageLoader>
      <div className="AppLayout">
        <Navbar />
        <main className="AppMain"><Suspense fallback={<PageHold />}><Outlet /></Suspense></main>
        <Footer />
        <BackToTop />
      </div>
    </PageLoader>
  </QueryClientProvider>
);

const LegacyRedirect=({To})=>{
  const Params=useParams();
  const {search,hash}=useLocation();
  const [Path,Anchor]=To.split("#");
  const Target=Path.replace(/:(\w+)/g,(_,Key)=>encodeURIComponent(Params[Key]??""));
  return <Navigate to={`${Target}${search}${hash||(Anchor?`#${Anchor}`:"")}`} replace />;
};

const Private=(Element)=><PrivateRoute>{Element}</PrivateRoute>;

const Paths=[
  {path:"/",element:<Home />},
  {path:"/claws",element:<Claws />},
  {path:"/claws/new",element:Private(<NewClaw />)},
  {path:"/claws/:_id",element:<ClawDetail />},
  {path:"/my-claws",element:Private(<MyClaws />)},
  {path:"/hunts",element:<Hunts />},
  {path:"/hunts/new",element:Private(<PostHunt />)},
  {path:"/hunts/:id",element:<HuntDetail />},
  {path:"/my-hunts",element:Private(<Hunts />)},
  {path:"/orders",element:Private(<Engagements />)},
  {path:"/orders/:id",element:Private(<EngagementDetail />)},
  {path:"/engagements",element:<LegacyRedirect To="/orders" />},
  {path:"/engagements/:id",element:<LegacyRedirect To="/orders/:id" />},
  {path:"/pay/:_id",element:<LegacyRedirect To="/orders/:_id#escrow" />},
  {path:"/success",element:Private(<Success />)},
  {path:"/wallet",element:Private(<Wallet />)},
  {path:"/messages",element:Private(<Messages />)},
  {path:"/message/:conversationID",element:Private(<Message />)},
  {path:"/admin",element:Private(<Admin />)},
  {path:"/admin/dlp",element:Private(<Admin />)},
  {path:"/analytics",element:Private(<Admin />)},
  {path:"/info/:slug",element:<InfoPage />},
  {path:"/how-it-works",element:<HowItWorks />},
  {path:"/for-pouncers",element:<ForPouncers />},
  {path:"/teams",element:<Teams />},
  {path:"/login",element:<Login />},
  {path:"/register",element:<Register />},
  {path:"/join",element:<Register />},
  {path:"/gigs",element:<LegacyRedirect To="/claws" />},
  {path:"/gig/:_id",element:<LegacyRedirect To="/claws/:_id" />},
  {path:"/my-gigs",element:<LegacyRedirect To="/my-claws" />},
  {path:"/organize",element:<LegacyRedirect To="/claws/new" />},
  {path:"*",element:<NotFound />},
];

const Router=createBrowserRouter([{path:"/",element:<Layout />,children:Paths}]);

const AuthHydrator=({children})=>{
  const SetUser=useSetRecoilState(userAtom);
  useEffect(()=>{
    const HandleExpired=()=>{
      ClearSession();
      SetUser(null);
    };
    window.addEventListener(SessionExpiredEvent,HandleExpired);
    if(localStorage.getItem(TokenKey)){
      FetchCurrentUser().then((FreshUser)=>SetUser(FreshUser)).catch(HandleExpired);
    }
    return()=>window.removeEventListener(SessionExpiredEvent,HandleExpired);
  },[SetUser]);
  return children;
};

function App(){
  return(
    <div className="App">
      <RecoilRoot>
        <AuthHydrator>
          <RouterProvider router={Router} />
          <Toaster />
          <NiceTryModal />
        </AuthHydrator>
      </RecoilRoot>
    </div>
  );
}

export default App;
