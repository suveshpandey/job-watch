import type { Company } from "@jobwatch/core";

export const bigTech: Company[] = [
  { id: "google", name: "Google", careerUrl: "https://www.google.com/about/careers/applications/", category: "big-tech", tags: [], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "microsoft", name: "Microsoft", careerUrl: "https://careers.microsoft.com/", category: "big-tech", tags: [], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "amazon", name: "Amazon", careerUrl: "https://www.amazon.jobs/", category: "big-tech", tags: [], source: { type: "custom", adapter: "amazon" } },
  { id: "apple", name: "Apple", careerUrl: "https://jobs.apple.com/", category: "big-tech", tags: [], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "meta", name: "Meta", careerUrl: "https://www.metacareers.com/", category: "big-tech", tags: [], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "netflix", name: "Netflix", careerUrl: "https://jobs.netflix.com/", category: "big-tech", tags: [], source: { type: "eightfold", host: "explore.jobs.netflix.net", domain: "netflix.com" } },
  { id: "nvidia", name: "NVIDIA", careerUrl: "https://www.nvidia.com/en-us/about-nvidia/careers/", category: "big-tech", tags: ["ai"], source: { type: "workday", host: "nvidia.wd5.myworkdayjobs.com", tenant: "nvidia", site: "NVIDIAExternalCareerSite" } },
  { id: "tesla", name: "Tesla", careerUrl: "https://www.tesla.com/careers", category: "big-tech", tags: [], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "oracle", name: "Oracle", careerUrl: "https://careers.oracle.com/", category: "big-tech", tags: [], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "salesforce", name: "Salesforce", careerUrl: "https://careers.salesforce.com/", category: "big-tech", tags: [], source: { type: "workday", host: "salesforce.wd12.myworkdayjobs.com", tenant: "salesforce", site: "External_Career_Site" } },
  { id: "adobe", name: "Adobe", careerUrl: "https://careers.adobe.com/", category: "big-tech", tags: [], source: { type: "workday", host: "adobe.wd5.myworkdayjobs.com", tenant: "adobe", site: "external_experienced" } },
  { id: "ibm", name: "IBM", careerUrl: "https://www.ibm.com/careers", category: "big-tech", tags: [], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "intel", name: "Intel", careerUrl: "https://jobs.intel.com/", category: "big-tech", tags: [], source: { type: "workday", host: "intel.wd1.myworkdayjobs.com", tenant: "intel", site: "External" } },
  { id: "amd", name: "AMD", careerUrl: "https://careers.amd.com/", category: "big-tech", tags: [], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "qualcomm", name: "Qualcomm", careerUrl: "https://www.qualcomm.com/company/careers", category: "big-tech", tags: [], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "cisco", name: "Cisco", careerUrl: "https://jobs.cisco.com/", category: "big-tech", tags: [], source: { type: "workday", host: "cisco.wd5.myworkdayjobs.com", tenant: "cisco", site: "Cisco_Careers" } },
  { id: "sap", name: "SAP", careerUrl: "https://jobs.sap.com/", category: "big-tech", tags: [], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "uber", name: "Uber", careerUrl: "https://www.uber.com/us/en/careers/", category: "big-tech", tags: [], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "airbnb", name: "Airbnb", careerUrl: "https://careers.airbnb.com/", category: "big-tech", tags: [], source: { type: "greenhouse", board: "airbnb" } },
  { id: "linkedin", name: "LinkedIn", careerUrl: "https://careers.linkedin.com/", category: "big-tech", tags: [], source: { type: "lever", company: "linkedin" } },
];
