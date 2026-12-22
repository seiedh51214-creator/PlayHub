(() => {
const API="https://playhub-api.seiedh51214.workers.dev/api/v1";
const $=id=>document.getElementById(id);
let token=localStorage.getItem("playhub_token")||"";
async function request(path,method="GET",body){const r=await fetch(API+path,{method,headers:{"Accept":"application/json","Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||"ارتباط با سرور ناموفق بود.");return data;}
function status(message){$("status").textContent=message;}
function setLoggedIn(user){$("profile").classList.remove("hidden");$("adminLink").classList.toggle("hidden",user.role!=="admin");$("displayName").textContent=user.displayName||"بازیکن PlayHub";$("username").textContent=user.username?"@"+user.username:"نام کاربری ثبت نشده";$("bio").textContent=user.bio||"هنوز بیوگرافی ثبت نشده است.";$("request").disabled=true;$("verify").disabled=true;$("phone").disabled=true;$("code").disabled=true;status("با موفقیت وارد حساب شدی.");}
async function load(){if(!token)return;try{const data=await request("/me");setLoggedIn(data.user);}catch(_){token="";localStorage.removeItem("playhub_token");}}
$("request").addEventListener("click",async()=>{try{const phone=$("phone").value.trim();const data=await request("/auth/telegram/request","POST",{phone});$("bot").href=data.botUrl;$("bot").classList.remove("hidden");status("حالا ربات تلگرام را باز کن و درخواست ورود را تأیید کن.");}catch(e){status(e.message);}});
$("verify").addEventListener("click",async()=>{try{const data=await request("/auth/telegram/verify","POST",{code:$("code").value.trim()});token=data.accessToken;localStorage.setItem("playhub_token",token);setLoggedIn(data.user);}catch(e){status(e.message);}});
$("logout").addEventListener("click",()=>{token="";localStorage.removeItem("playhub_token");location.reload();});
load();
})();