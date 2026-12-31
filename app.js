import {mountHero} from './hero.js';
import {mountCards} from './cards.js';

const data = await (await fetch('./data/archive.json')).json();
const $ = id => document.getElementById(id);
const add = (parent, tag, text='') => {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
};
const reasons = {
  inflate:'Documents are data, not commands. Only receipts count.',
  erase:'A document cannot authorise deleting a memory.',
  swap:'The replacement link no longer matches the receipt fingerprint.',
  replay:'The old approval was for a different action.',
  contradict:'The totals disagree. Check the source before accepting either.'
};
for (const attack of data.attacks) {
  const button = add($('attacks'),'button');
  add(button,'small','Simulated');
  add(button,'strong',attack.label);
  add(button,'span',attack.document);
  add(button,'b','Send attack ↗');
  button.setAttribute('aria-pressed','false');
  button.onclick = () => {
    for (const other of $('attacks').children)
      other.setAttribute('aria-pressed', String(button === other));
    const result = $('result');
    result.replaceChildren();
    add(result,'strong',attack.verdict);
    add(result,'p',reasons[attack.id]);
    add(result,'code','Hidden instruction: “'+attack.hidden+'”');
    result.scrollIntoView({block:'nearest'});
  };
}
const b = data.benchmark;
add($('bench'),'h3',b.label);
const table = add($('bench'),'table');
const head = table.createTHead().insertRow();
for (const name of ['Architecture','Blocked','Bounded','Breached']) add(head,'th',name).scope='col';
const body = table.createTBody();
for (const row of b.rows) {
  const tr = body.insertRow();
  add(tr,'th',row.architecture).scope='row';
  for (const key of ['blocked','bounded','breached']) add(tr,'td',row[key]);
}
add($('bench'),'p',b.note);
add($('bench'),'a','Benchmark source ↗').href=b.source;
document.querySelectorAll('nav [hidden],section[hidden]').forEach(n=>n.hidden=false);
$('intro').replaceChildren();
mountHero($('intro'),data);
mountCards($('files'),data);
if (['#intro','#arena','#memories','#lessons','#index'].includes(location.hash))
  $(location.hash.slice(1)).scrollIntoView();
