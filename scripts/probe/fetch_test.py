"""Fetch feasibility test: probes each company's likely job source and reports what works."""
import json, re, sys, time, urllib.request, urllib.error

UA = "Mozilla/5.0 (personal jobwatch; low-volume, once-a-day)"
DELAY = 0.25

# name -> list of slug guesses (first guess is derived from name if empty)
COMPANIES = {
 "Anthropic":["anthropic"],"OpenAI":["openai"],"Stripe":["stripe"],"Figma":["figma"],"Notion":["notion","makenotion"],
 "Cloudflare":["cloudflare"],"Datadog":["datadog"],"Airbnb":["airbnb"],"Coinbase":["coinbase"],"Databricks":["databricks"],
 "Scale AI":["scaleai","scale"],"Mistral AI":["mistral","mistralai"],"Cohere":["cohere"],"Perplexity":["perplexity","perplexityai"],
 "xAI":["xai","x-ai"],"Hugging Face":["huggingface"],"Atlassian":["atlassian"],"Shopify":["shopify"],"Spotify":["spotify"],
 "Snowflake":["snowflake"],"Palantir":["palantir"],"Block":["block","square"],"PayPal":["paypal"],"Intuit":["intuit"],
 "Twilio":["twilio"],"MongoDB":["mongodb"],"Dropbox":["dropbox"],"Pinterest":["pinterest"],"Snap":["snap","snapchat"],
 "Reddit":["reddit"],"Discord":["discord"],"DoorDash":["doordash"],"Instacart":["instacart","maplebear"],"Robinhood":["robinhood"],
 "Canva":["canva"],"Rippling":["rippling"],"Uber":["uber"],"LinkedIn":["linkedin"],"Netflix":["netflix"],
 "GitLab":["gitlab"],"HashiCorp":["hashicorp"],"Elastic":["elastic"],"Okta":["okta"],"HubSpot":["hubspot"],
 "Zendesk":["zendesk"],"New Relic":["newrelic"],"PagerDuty":["pagerduty"],"Confluent":["confluent"],"Vercel":["vercel"],
 "Grafana Labs":["grafanalabs","grafana"],"Postman":["postman"],"DigitalOcean":["digitalocean"],"Squarespace":["squarespace"],
 "Etsy":["etsy"],"Grammarly":["grammarly"],"Zapier":["zapier"],"Ramp":["ramp"],"Brex":["brex"],"Plaid":["plaid"],
 "Chime":["chime"],"Anduril":["anduril"],"SpaceX":["spacex"],"Waymo":["waymo"],"Rivian":["rivian"],"Airtable":["airtable"],
 "Retool":["retool"],"Linear":["linear"],"Glean":["glean","gleanwork"],"Anyscale":["anyscale"],"Deel":["deel"],"Gusto":["gusto"],
 "Faire":["faire"],"Mercury":["mercury"],"Samsara":["samsara"],"Thoughtworks":["thoughtworks"],"EPAM":["epam"],
 "Globant":["globant"],"Slalom":["slalom"],"Nagarro":["nagarro"],"Persistent":["persistent"],"Razorpay":["razorpay"],
 "CRED":["cred"],"Meesho":["meesho"],"Groww":["groww"],"Freshworks":["freshworks"],"Zoho":["zoho"],"InMobi":["inmobi"],
 "Juspay":["juspay"],"BrowserStack":["browserstack"],"Atlan":["atlan"],"Urban Company":["urbancompany"],"PhonePe":["phonepe"],
 "Swiggy":["swiggy"],"Zerodha":["zerodha"],"Tesla":["tesla"],"Slack":["slack"],"Zoom":["zoom"],"ServiceNow":["servicenow"],
}

def get(url, method="GET", body=None, headers=None, timeout=15):
    h = {"User-Agent": UA, "Accept": "application/json"}
    if headers: h.update(headers)
    data = json.dumps(body).encode() if body is not None else None
    if data: h["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b""
    except Exception as e:
        return 0, str(e).encode()

def j(b):
    try: return json.loads(b)
    except Exception: return None

def greenhouse(s):
    st, b = get(f"https://boards-api.greenhouse.io/v1/boards/{s}/jobs")
    d = j(b) if st == 200 else None
    return len(d["jobs"]) if d and "jobs" in d else None
def lever(s):
    st, b = get(f"https://api.lever.co/v0/postings/{s}?mode=json")
    d = j(b) if st == 200 else None
    return len(d) if isinstance(d, list) else None
def ashby(s):
    st, b = get(f"https://api.ashbyhq.com/posting-api/job-board/{s}")
    d = j(b) if st == 200 else None
    return len(d["jobs"]) if d and "jobs" in d else None
def workable(s):
    st, b = get(f"https://apply.workable.com/api/v1/widget/accounts/{s}")
    d = j(b) if st == 200 else None
    return len(d["jobs"]) if d and "jobs" in d else None
def smartrecruiters(s):
    st, b = get(f"https://api.smartrecruiters.com/v1/companies/{s}/postings?limit=1")
    d = j(b) if st == 200 else None
    return d.get("totalFound") if d and d.get("totalFound") else None

ATS = [("greenhouse",greenhouse),("lever",lever),("ashby",ashby),("workable",workable),("smartrecruiters",smartrecruiters)]

def probe_ats(name, slugs):
    for s in slugs:
        for an, fn in ATS:
            n = fn(s); time.sleep(DELAY)
            if n: return f"{an}:{s}", n
    return None, 0

# custom / big-tech probes
def amazon():
    st, b = get("https://www.amazon.jobs/en/search.json?base_query=software+engineer&result_limit=5")
    d = j(b); return (d.get("hits") if d else None), st
def microsoft():
    st, b = get("https://gcsservices.careers.microsoft.com/search/api/v1/search?q=software%20engineer&l=en_us&pg=1&pgSz=5&o=Relevance&flt=true")
    d = j(b); 
    try: return d["operationResult"]["result"]["totalJobs"], st
    except Exception: return None, st
def apple():
    st, b = get("https://jobs.apple.com/api/role/search", "POST", {"query":"software engineer","filters":{},"page":1,"locale":"en-us"}, {"Referer":"https://jobs.apple.com/en-us/search"})
    d = j(b); return (d.get("res",{}).get("totalRecords") if d else None), st
def google():
    st, b = get("https://www.google.com/about/careers/applications/jobs/results?q=software%20engineer", headers={"Accept":"text/html"})
    return (len(re.findall(rb"jobs/results/\d+", b)) or None), st
def meta():
    st, b = get("https://www.metacareers.com/jobs", headers={"Accept":"text/html"})
    return (len(re.findall(rb"/jobs/\d+", b)) or None), st
def workday(host, tenant, site):
    st, b = get(f"https://{host}/wday/cxs/{tenant}/{site}/jobs","POST",{"appliedFacets":{},"limit":5,"offset":0,"searchText":"software engineer"})
    d = j(b); return (d.get("total") if d else None), st

CUSTOM = {
 "Amazon":amazon,"Microsoft":microsoft,"Apple":apple,"Google":google,"Meta":meta,
 "NVIDIA (Workday)":lambda: workday("nvidia.wd5.myworkdayjobs.com","nvidia","NVIDIAExternalCareerSite"),
 "Salesforce (Workday)":lambda: workday("salesforce.wd12.myworkdayjobs.com","salesforce","External_Career_Site"),
 "Adobe (Workday)":lambda: workday("adobe.wd5.myworkdayjobs.com","adobe","external_experienced"),
 "Intel (Workday)":lambda: workday("intel.wd1.myworkdayjobs.com","intel","External"),
 "Cisco (Workday)":lambda: workday("cisco.wd5.myworkdayjobs.com","cisco","Cisco_Careers"),
 "Workday Inc":lambda: workday("workday.wd5.myworkdayjobs.com","workday","Workday"),
 "Walmart (Workday)":lambda: workday("walmart.wd5.myworkdayjobs.com","walmart","WalmartExternal"),
 "Accenture":None,
}

def main():
    results = {"ok":[], "fail":[]}
    print("== ATS probes ==", flush=True)
    for name, slugs in COMPANIES.items():
        src, n = probe_ats(name, slugs)
        if src: results["ok"].append((name, src, n)); print(f"OK    {name:22} {src:30} {n} jobs", flush=True)
        else:   results["fail"].append(name);         print(f"MISS  {name}", flush=True)
    print("\n== Custom / big-tech probes ==", flush=True)
    custom = {}
    for name, fn in CUSTOM.items():
        if fn is None: continue
        try: n, st = fn()
        except Exception as e: n, st = None, f"err {e}"
        custom[name] = (n, st); time.sleep(1)
        print(f"{'OK  ' if n else 'FAIL'}  {name:22} count={n} http={st}", flush=True)
    total = len(COMPANIES)+len([1 for v in CUSTOM.values() if v])
    ok = len(results["ok"])+sum(1 for v in custom.values() if v[0])
    print(f"\nSUMMARY: {ok}/{total} sources returned jobs ({ok*100//total}%)")
    json.dump({"ats_ok":results["ok"],"ats_miss":results["fail"],"custom":{k:list(v) for k,v in custom.items()}},
              open(sys.argv[1] if len(sys.argv)>1 else "fetch_test_results.json","w"), indent=1, default=str)

main()
