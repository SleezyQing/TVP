(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const configReady = window.TVP_SUPABASE_URL && !window.TVP_SUPABASE_URL.includes("YOUR-PROJECT") && window.TVP_SUPABASE_ANON_KEY && !window.TVP_SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");
  const hasSDK = window.supabase && typeof window.supabase.createClient === "function";
  const loginPanel=$("login-panel"), dashboard=$("dashboard"), signout=$("signout-button"), warning=$("config-warning");
  let client=null, currentUser=null;
  const message=(text, bad=false)=>{
    const target = dashboard && dashboard.classList.contains("admin-hidden") ? $("login-message") : $("admin-message");
    if(!target) return;
    target.textContent=text;target.hidden=false;target.style.borderLeftColor=bad?"#e05b50":"var(--accent)";
  };
  const safeUrl=(value)=>{if(!value)return null;try{const u=new URL(value);return ["https:","http:"].includes(u.protocol)?u.toString():null;}catch{return null;}};
  const textEl=(tag, text, cls)=>{const el=document.createElement(tag);el.textContent=text||"";if(cls)el.className=cls;return el;};
  function resetForm(){$("project-form").reset();$("project-id").value="";$("form-heading").textContent="Add a project";$("save-project").textContent="Save project";}
  async function loadProjects(){
    const host=$("project-list");host.replaceChildren(textEl("p","Loading…","admin-note"));
    const {data,error}=await client.from("projects").select("id,title,category,summary,tools,repo_url,documentation_url,demo_url,image_url,status,featured,updated_at").order("updated_at",{ascending:false});
    if(error){host.replaceChildren(textEl("p","Could not load projects: "+error.message,"admin-note"));return;}
    host.replaceChildren();
    if(!data.length){host.append(textEl("p","No projects yet. Add your first project above.","admin-note"));return;}
    data.forEach(project=>{
      const row=document.createElement("article");row.className="admin-project-row";
      const info=document.createElement("div");info.append(textEl("h3",project.title));info.append(textEl("p",`${project.category} · ${project.status.toUpperCase()} · Updated ${new Date(project.updated_at).toLocaleString()}`));
      const actions=document.createElement("div");actions.className="admin-row-actions";
      const view=document.createElement("button");view.type="button";view.textContent="View";view.addEventListener("click",()=>viewProject(project));
      const edit=document.createElement("button");edit.type="button";edit.textContent="Edit";edit.addEventListener("click",()=>fillForm(project));
      const toggle=document.createElement("button");toggle.type="button";toggle.textContent=project.status==="published"?"Unpublish":"Publish";toggle.addEventListener("click",()=>changeStatus(project));
      const del=document.createElement("button");del.type="button";del.className="danger";del.textContent="Delete";del.addEventListener("click",()=>deleteProject(project));
      actions.append(view,edit,toggle,del);row.append(info,actions);host.append(row);
    });
  }
  function viewProject(p){
    const dialog=$("project-view-dialog"), host=$("view-project-content");
    $("view-title").textContent=p.title;
    host.replaceChildren();
    const add=(label,value)=>{const section=document.createElement("section");section.className="admin-view-field";const heading=textEl("h3",label);const body=textEl("p",value||"Not provided");section.append(heading,body);host.append(section);};
    add("Category",p.category);add("Visibility",p.status);add("Description",p.summary);add("Tools and technologies",(p.tools||[]).join(", "));
    [["Repository",p.repo_url],["Documentation",p.documentation_url],["Demo",p.demo_url],["Image",p.image_url]].forEach(([label,value])=>{
      if(!value)return;const safe=safeUrl(value);if(!safe)return;const link=document.createElement("a");link.href=safe;link.target="_blank";link.rel="noopener noreferrer";link.textContent=label+" ↗";link.className="admin-view-link";host.append(link);
    });
    add("Featured",p.featured?"Yes":"No");
    dialog.showModal();
  }
  function fillForm(p){
    $("project-id").value=p.id;$("title").value=p.title;$("category").value=p.category;$("summary").value=p.summary;$("tools").value=(p.tools||[]).join(", ");$("status").value=p.status;$("repo-url").value=p.repo_url||"";$("documentation-url").value=p.documentation_url||"";$("demo-url").value=p.demo_url||"";$("image-url").value=p.image_url||"";$("featured").checked=!!p.featured;$("confirm-scope").checked=false;$("form-heading").textContent="Edit project";$("save-project").textContent="Update project";window.scrollTo({top:0,behavior:"smooth"});
  }
  async function changeStatus(p){const next=p.status==="published"?"draft":"published";if(!confirm(`${next==="published"?"Publish":"Unpublish"} “${p.title}”?`))return;const {error}=await client.from("projects").update({status:next}).eq("id",p.id);if(error)message("Status update failed: "+error.message,true);else{message(`Project ${next=== "published"?"published":"unpublished"}.`);await loadProjects();}}
  async function deleteProject(p){if(!confirm(`Permanently delete “${p.title}”? This cannot be undone.`))return;const {error}=await client.from("projects").delete().eq("id",p.id);if(error)message("Delete failed: "+error.message,true);else{message("Project deleted.");await loadProjects();}}
  async function loadAudit(){const host=$("audit-list");const {data,error}=await client.from("project_audit_log").select("action,project_title,created_at").order("created_at",{ascending:false}).limit(12);host.replaceChildren();if(error){host.append(textEl("p","Activity log unavailable: "+error.message,"admin-note"));return;}if(!data.length){host.append(textEl("p","No activity recorded yet.","admin-note"));return;}data.forEach(item=>{host.append(textEl("div",`${new Date(item.created_at).toLocaleString()} — ${item.action} — ${item.project_title||"Project"}`,"audit-item"));});}
  async function showDashboard(){currentUser=(await client.auth.getUser()).data.user;if(!currentUser)return;loginPanel.classList.add("admin-hidden");dashboard.classList.remove("admin-hidden");signout.classList.remove("admin-hidden");await loadProjects();await loadAudit();}
  if(!configReady||!hasSDK){warning.hidden=false;loginPanel.classList.remove("admin-hidden");$("login-form").addEventListener("submit",e=>{e.preventDefault();message("Configure Supabase first. See supabase-setup.sql and README.",true);});return;}
  client=window.supabase.createClient(window.TVP_SUPABASE_URL,window.TVP_SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  client.auth.getSession().then(({data})=>{if(data.session)showDashboard();});
  client.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_OUT"||!session){currentUser=null;dashboard.classList.add("admin-hidden");signout.classList.add("admin-hidden");loginPanel.classList.remove("admin-hidden");}});
  $("login-form").addEventListener("submit",async e=>{e.preventDefault();const button=e.submitter;button.disabled=true;button.textContent="Signing in…";const {error}=await client.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});button.disabled=false;button.textContent="Sign in securely ↗";if(error)message("Sign-in failed. Check credentials or account status.",true);else{message("Signed in.");await showDashboard();}});
  signout.addEventListener("click",async()=>{const {error}=await client.auth.signOut();if(error)message("Sign-out failed: "+error.message,true);});
  $("reset-form").addEventListener("click",resetForm);
  $("close-project-view").addEventListener("click",()=>$("project-view-dialog").close());
  $("project-form").addEventListener("submit",async e=>{
    e.preventDefault();if(!currentUser){message("Your session has expired. Sign in again.",true);return;}if(!$("confirm-scope").checked){message("Confirm that the project contains no secrets or unauthorized data before saving.",true);return;}
    const urls=["repo-url","documentation-url","demo-url","image-url"].map(id=>safeUrl($(id).value.trim()));
    if(["repo-url","documentation-url","demo-url","image-url"].some((id,i)=>$(id).value.trim()&&!urls[i])){message("Use valid HTTP or HTTPS URLs for project links.",true);return;}
    const payload={title:$("title").value.trim(),category:$("category").value,summary:$("summary").value.trim(),tools:$("tools").value.split(",").map(x=>x.trim()).filter(Boolean).slice(0,20),status:$("status").value,repo_url:urls[0],documentation_url:urls[1],demo_url:urls[2],image_url:urls[3],featured:$("featured").checked,owner_id:currentUser.id};
    const id=$("project-id").value;const button=$("save-project");button.disabled=true;button.textContent="Saving…";
    const result=id?await client.from("projects").update(payload).eq("id",id).select("id").single():await client.from("projects").insert(payload).select("id").single();
    button.disabled=false;button.textContent=id?"Update project":"Save project";
    if(result.error){message("Save failed: "+result.error.message,true);return;}message(id?"Project updated.":"Project created.");resetForm();await loadProjects();await loadAudit();
  });
})();