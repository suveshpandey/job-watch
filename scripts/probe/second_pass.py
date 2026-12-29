"""Second-pass probe: try alternative slugs / custom endpoints for companies the first pass missed."""
import json, time, urllib.request, urllib.error, urllib.parse
UA="Mozilla/5.0 (personal jobwatch; low-volume)"
def req(url, method="GET", body=None, headers=None, t=15):
    h={"User-Agent":UA,"Accept":"application/json"}; h.update(headers or {})
    data=json.dumps(body).encode() if body is not None else None
    if data: h["Content-Type"]="application/json"
    r=urllib.request.Request(url,data=data,headers=h,method=method)
    try:
        with urllib.request.urlopen(r,timeout=t) as x: return x.status,x.read()
    except urllib.error.HTTPError as e: return e.code,b""
    except Exception as e: return 0,str(e).encode()
def J(b):
    try: return json.loads(b)
    except Exception: return None
out={}
def rec(name,kind,detail,n):
    out.setdefault(name,[]).append((kind,detail,n)); print(("OK   " if n else "miss ")+f"{name:18} {kind:10} {detail} -> {n}",flush=True); time.sleep(0.3)

# ATS slug variants
GH={"DoorDash":["doordashusa","doordash"],"Anduril":["andurilindustries","anduril"],"HubSpot":["hubspot","hubspotjobs"],
 "Snap":["snap","snapchat"],"Rippling":["rippling"],"Postman":["postman"],"Confluent":["confluent"],"Grammarly":["grammarly"],
 "DigitalOcean":["digitalocean98","digitalocean"],"Etsy":["etsy"],"Retool":["retool"],"Deel":["deel"],"Razorpay":["razorpay"],
 "xAI":["xai"],"Zendesk":["zendesk"],"Slack":["slack"],"Shopify":["shopify"],"Uber":["uber"],"Rivian":["rivian"],"Juspay":["juspay"],
 "BrowserStack":["browserstack"],"Spotify":["spotify"],"Intuit":["intuit"],"PayPal":["paypal"],"Mistral AI":["mistral","mistralai"],
 "Urban Company":["urbancompany"],"Zerodha":["zerodha"],"PhonePe":["phonepe"],"Hashicorp":["hashicorp"],"Netflix":["netflix"]}
for n,slugs in GH.items():
    for s in slugs:
        st,b=req(f"https://boards-api.greenhouse.io/v1/boards/{s}/jobs"); d=J(b) if st==200 else None
        if d and d.get("jobs"): rec(n,"greenhouse",s,len(d["jobs"])); break
        st,b=req(f"https://api.lever.co/v0/postings/{s}?mode=json"); d=J(b) if st==200 else None
        if isinstance(d,list) and d: rec(n,"lever",s,len(d)); break
        st,b=req(f"https://api.ashbyhq.com/posting-api/job-board/{s}"); d=J(b) if st==200 else None
        if d and d.get("jobs"): rec(n,"ashby",s,len(d["jobs"])); break
        time.sleep(0.2)
# custom endpoints
st,b=req("https://www.atlassian.com/endpoint/careers/listings"); d=J(b); rec("Atlassian","custom","/endpoint/careers/listings",len(d) if isinstance(d,list) else 0)
st,b=req("https://explore.jobs.netflix.net/api/apply/v2/jobs?domain=netflix.com&start=0&num=10&query=software%20engineer"); d=J(b); rec("Netflix","eightfold","explore.jobs.netflix.net",(d or {}).get("count") if d else 0)
st,b=req("https://paypal.eightfold.ai/api/apply/v2/jobs?domain=paypal.com&start=0&num=10&query=software%20engineer"); d=J(b); rec("PayPal","eightfold","paypal.eightfold.ai",(d or {}).get("count") if d else 0)
st,b=req("https://apply.careers.microsoft.com/api/pcsx/search?domain=microsoft.com&query=software%20engineer&location=India&start=0"); d=J(b)
try: n=d["data"]["count"]
except Exception: n=0
rec("Microsoft","pcsx","apply.careers.microsoft.com",n or 0)
st,b=req("https://www.uber.com/api/loadSearchJobsResults?localeCode=en","POST",{"params":{"query":"software engineer"},"page":0,"limit":10},{"x-csrf-token":"x"}); d=J(b)
try: n=d["data"]["totalResults"]["low"]
except Exception: n=0
rec("Uber","custom","loadSearchJobsResults",n)
st,b=req("https://api-dot-new-spotifyjobs-com.nw.r.appspot.com/wp-json/animal/v1/job/search"); d=J(b)
rec("Spotify","custom","spotify api",len(d.get("result",[])) if isinstance(d,dict) else 0)
# Workday guesses
WD=[("AMD","amd.wd1.myworkdayjobs.com","amd","AMD"),("Qualcomm","qualcomm.wd12.myworkdayjobs.com","qualcomm","External"),
 ("Zoom","zoom.wd5.myworkdayjobs.com","zoom","Zoom"),("Intuit","intuit.wd1.myworkdayjobs.com","intuit","Intuit"),
 ("Snap","snapchat.wd1.myworkdayjobs.com","snapchat","snap"),("Rivian","rivian.wd1.myworkdayjobs.com","rivian","EXTERNAL_CAREERS"),
 ("Walmart","walmart.wd5.myworkdayjobs.com","walmart","WalmartExternal"),("Zendesk","zendesk.wd1.myworkdayjobs.com","zendesk","zendesk"),
 ("Expedia","expedia.wd5.myworkdayjobs.com","expedia","search"),("Mastercard","mastercard.wd1.myworkdayjobs.com","mastercard","CorporateCareers"),
 ("Dell","dell.wd1.myworkdayjobs.com","dell","External"),("HP","hp.wd5.myworkdayjobs.com","hp","ExternalCareerSite"),
 ("Autodesk","autodesk.wd1.myworkdayjobs.com","autodesk","Ext"),("Visa","visa.wd1.myworkdayjobs.com","visa","Visa_Early_Careers"),
 ("Capgemini?","capgemini.wd3.myworkdayjobs.com","capgemini","capgemini"),("Wipro","wipro.wd3.myworkdayjobs.com","wipro","wipro"),
 ("Cognizant","cognizant.wd1.myworkdayjobs.com","cognizant","CognizantCareers"),("HCLTech","hcltech.wd3.myworkdayjobs.com","hcltech","HCLTech"),
 ("Walmart2","walmart.wd5.myworkdayjobs.com","walmart","WalmartExternal")]
for n,h,t,sname in WD:
    st,b=req(f"https://{h}/wday/cxs/{t}/{sname}/jobs","POST",{"appliedFacets":{},"limit":20,"offset":0,"searchText":"software engineer"}); d=J(b)
    rec(n,"workday",f"{h}|{t}|{sname} http={st}",(d or {}).get("total") if d else 0)
json.dump(out,open("scripts/probe/second_pass_results.json","w"),indent=1)
