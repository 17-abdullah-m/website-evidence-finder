const $ = id => document.getElementById(id);
const node = (tag, text, cls) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (cls) element.className = cls;
  return element;
};
const pretty = s => s.replaceAll("_", " ").replace(/^./, c => c.toUpperCase());
let spec, last, revision = 0;
const readers = new Map();

function control(value) {
  let el, read;
  if (typeof value === "boolean") {
    el = node("select");
    for (const v of ["true", "false"]) el.add(new Option(v,v));
    el.value = String(value);
    read = () => el.value === "true";
  } else if (typeof value === "object") {
    el = node("textarea");
    el.value = JSON.stringify(value, null, 2);
    el.rows = Math.min(9, el.value.split("\n").length);
    read = () => JSON.parse(el.value);
  } else {
    el = node("input");
    el.type = typeof value === "number" ? "number" : "text";
    if (el.type === "number") {el.step = "any"; el.min = "0"; el.required = true;}
    el.value = value;
    read = () => {
      if (el.type !== "number") return el.value;
      if (!Number.isFinite(el.valueAsNumber)) throw Error("Enter a number.");
      return el.valueAsNumber;
    };
  }
  return [el, read];
}

function scenario() {
  const data = structuredClone(spec.input);
  if ($("preset").selectedIndex) Object.assign(data, structuredClone(spec.alternative));
  readers.clear();
  $("fields").replaceChildren();
  for (const [k,v] of Object.entries(data)) {
    const lab = node("label", pretty(k));
    $("fields").append(lab);
    const columns = spec.columns[k];
    if (columns && Array.isArray(v)) {
      const wrap = node("div", undefined, "gridwrap"), table = node("table");
      const head = table.createTHead().insertRow();
      columns.forEach(c => head.append(node("th", c)));
      const body = table.createTBody(), rows = [];
      for (const row of v) {
        const tr = body.insertRow(), cells = [];
        row.forEach((cell,i) => {
          const [el, read] = control(cell);
          el.setAttribute("aria-label", columns[i] + " row " + (rows.length+1));
          tr.insertCell().append(el);
          cells.push(read);
        });
        rows.push(cells);
      }
      wrap.append(table); $("fields").append(wrap);
      readers.set(k, () => rows.map(row => row.map(get => get())));
    } else {
      const [el, get] = control(v);
      el.id = "field-" + k;
      lab.htmlFor = el.id;
      if (el.tagName === "TEXTAREA") $("fields").append(node("p","Editable JSON", "hint"));
      $("fields").append(el); readers.set(k,get);
    }
  }
  run();
}

function render(value) {
  if (value === null || typeof value !== "object") return node("span", String(value),"value");
  const box = node("div");
  const pairs = Object.entries(value);
  if (!pairs.length) box.append(node("span","No entries","hint"));
  for (const [k,v] of pairs) {
    const line = node("div",undefined,"block");
    if (!Array.isArray(value)) line.append(node("span",pretty(k),"key"));
    line.append(render(v)); box.append(line);
  }
  return box;
}

function dirty() {
  $("answer").replaceChildren();
  revision++; last = null; $("save").disabled = true;
  $("status").textContent = "Edited"; $("output").textContent = "Run analysis to update the decision.";
  $("trace").replaceChildren();
}

async function run() {
  $("answer").replaceChildren();
  const current = ++revision;
  last = null; $("save").disabled = true; $("status").textContent = "Running";
  try {
    const data = Object.fromEntries([...readers].map(([k,get]) => [k,get()]));
    const response = await fetch("/api/run",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
    const reply = await response.json();
    if (current !== revision) return;
    if (!response.ok) throw Error(reply.error);
    $("output").replaceChildren(render(reply.result));
    $("trace").replaceChildren(...reply.trace.map(t => node("li",t.step + " · " + t.detail)));
    last = {project:spec.name,input:data,...reply}; $("save").disabled = false;
    $("status").textContent = "Complete";
  } catch(error) {
    if (current !== revision) return;
    $("output").textContent = error.message; $("trace").replaceChildren(); $("status").textContent = "Check input";
  }
}
$("form").oninput = dirty;
$("form").onsubmit = event => {event.preventDefault(); run();};
$("preset").onchange = scenario;
$("save").onclick = () => {
  if (!last) return;
  const link = node("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:"application/json"}));
  link.download = spec.slug + "-decision.json"; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),1000);
};
fetch("/api/example").then(r => r.json()).then(data => {spec=data; $("analyst").hidden = !data.analyst_enabled; scenario();}).catch(() => {$("status").textContent="Could not load demo";});

$("ask").onclick = async () => {
  const version = revision;
  $("ask").disabled = true;
  $("answer").textContent = "Investigating…";
  try {
    const data = Object.fromEntries([...readers].map(([k,get]) => [k,get()]));
    const resp = await fetch("/api/ask",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({goal:$("question").value,input:data})});
    const report = await resp.json();
    if (!resp.ok) throw Error(report.error);
    if (version === revision) $("answer").replaceChildren(render(report));
  } catch(e) {
    if (version === revision) $("answer").textContent = e.message;
  } finally { $("ask").disabled = false; }
};
