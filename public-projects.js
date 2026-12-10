// Public project feed. Static HTML remains as fallback until Supabase is configured.
(() => {
  const host=document.querySelector("#projects-list");
  const configured=window.TVP_SUPABASE_URL&&!window.TVP_SUPABASE_URL.includes("YOUR-PROJECT")&&window.TVP_SUPABASE_ANON_KEY&&!window.TVP_SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");
  if(!host||!configured||!window.supabase)return;
  const client=window.supabase.createClient(window.TVP_SUPABASE_URL,window.TVP_SUPABASE_ANON_KEY);
  const make=(tag,txt,cls)=>{const e=document.createElement(tag);e.textContent=txt||"";if(cls)e.className=cls;return e;};
  const addLink=(parent,label,url)=>{if(!url)return;try{const u=new URL(url);if(!["https:","http:"].includes(u.protocol))return;const a=make("a",label,"text-link");a.href=u.href;a.target="_blank";a.rel="noopener noreferrer";parent.append(a);}catch{}};
  client.from("projects").select("id,title,category,summary,tools,repo_url,documentation_url,demo_url,image_url,featured,updated_at").eq("status","published").order("featured",{ascending:false}).order("updated_at",{ascending:false}).then(({data,error})=>{
    if(error){console.warn("Public projects feed unavailable; showing fallback projects.",error.message);return;}
    host.replaceChildren();if(!data.length){host.append(make("p","Projects are being prepared for publication.","small-note"));return;}
    data.forEach((p,i)=>{const card=document.createElement("article");card.className="project-entry reveal is-visible";card.dataset.category=p.category;const meta=document.createElement("div");meta.className="project-meta";meta.append(make("span",p.category.replaceAll("_"," ").toUpperCase()),make("span",String(i+1).padStart(2,"0")));card.append(meta,make("h2",p.title),make("p",p.summary));const tags=document.createElement("div");tags.className="tag-list";(p.tools||[]).forEach(t=>tags.append(make("span",t)));card.append(tags);addLink(card,"Repository ↗",p.repo_url);addLink(card,"Documentation ↗",p.documentation_url);addLink(card,"Demo ↗",p.demo_url);host.append(card);});
    document.querySelectorAll(".filter-button").forEach(button=>button.addEventListener("click",()=>{const f=button.dataset.filter;host.querySelectorAll(".project-entry").forEach(card=>card.hidden=!(f==="all"||card.dataset.category===f));}));
  });
})();