let policies=[],hits=[],selected=null,hasSearched=false;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=s=>/^https?:\/\//i.test(String(s||''))?s:'';
const grams=s=>{s=String(s||'').replace(/[\s，。；：、！？（）()]/g,'');let a=[];for(let i=0;i<s.length-1;i++)a.push(s.slice(i,i+2));return [...new Set(a)]};
const provinces=['北京市','天津市','上海市','重庆市','河北省','山西省','辽宁省','吉林省','黑龙江省','江苏省','浙江省','安徽省','福建省','江西省','山东省','河南省','湖北省','湖南省','广东省','海南省','四川省','贵州省','云南省','陕西省','甘肃省','青海省','内蒙古自治区','广西壮族自治区','西藏自治区','宁夏回族自治区','新疆维吾尔自治区'];
function buildRegions(){let texts=policies.map(p=>(p.title||'')+' '+(p.agency||''));let province=provinces.filter(x=>texts.some(t=>t.includes(x)));let counts=new Map();for(let p of policies)for(let t of [p.title||'',p.agency||'']){let m=t.match(/^([\u4e00-\u9fa5]{2,4}市)/);if(m&&!provinces.includes(m[1]))counts.set(m[1],(counts.get(m[1])||0)+1)}let cities=[...counts].filter(([n,c])=>c>=2&&!/人民|社会|劳动|政府|就业|全市|本市/.test(n)).map(x=>x[0]).sort((a,b)=>a.localeCompare(b,'zh'));$('region').innerHTML='<option value="">全部地区</option><optgroup label="省级地区">'+province.map(x=>'<option>'+esc(x)+'</option>').join('')+'</optgroup><optgroup label="城市">'+cities.map(x=>'<option>'+esc(x)+'</option>').join('')+'</optgroup>'}
const routes = ['profile', 'results', 'review'];

function renderRoute() {
  const hash = location.hash;
  const index = hash === '#query' ? 0 : routes.findIndex(route => hash === '#query/' + route);
  const onHome = index === -1;
  $('home-view').hidden = !onHome;
  $('query').hidden = onHome;
  if (onHome) {
    if (hash === '#guide') requestAnimationFrame(() => $('guide').scrollIntoView());
    else window.scrollTo(0, 0);
    return;
  }
  for (let i = 1; i <= routes.length; i++) $('step' + i).hidden = i !== index + 1;
  document.querySelectorAll('.step').forEach(button => {
    const current = Number(button.dataset.step) === index + 1;
    button.classList.toggle('active', current);
    button.disabled = false;
    if (current) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  if (index === 1 && !hasSearched) {
    $('results').innerHTML = '<p>填写基本情况或输入问题后，即可在这里查看候选政策。</p><a href="#query/profile">填写基本情况</a>';
  }
  if (index === 2 && !selected) {
    const href = hasSearched && hits.length ? '#query/results' : '#query/profile';
    const label = hasSearched && hits.length ? '查看候选政策' : '填写基本情况';
    $('review').innerHTML = '<p>请先检索政策，再选择一条查看申请条件和对应补贴。</p><a href="' + href + '">' + label + '</a>';
  }
  $('ask').hidden = !selected;
  if (!selected) $('answer').hidden = true;
  document.documentElement.scrollTop = 0;
  const heading = $('step' + (index + 1)).querySelector('h2');
  heading.tabIndex = -1;
  heading.focus({preventScroll: true});
}

function showStep(step) {
  const hash = '#query/' + routes[step - 1];
  if (location.hash === hash) renderRoute();
  else location.hash = hash;
}

window.addEventListener('hashchange', renderRoute);
renderRoute();

function identity(){return [...document.querySelectorAll('.choices input:checked')].map(x=>x.value)}
function rank(q,region,target,identities){let g=grams(q);return policies.filter(p=>{let area=(p.title||'')+' '+(p.agency||'');return (!region||area.includes(region))&&(!target||!p.target||p.target.includes(target))}).map(p=>{let title=(p.title||'')+' '+(p.type||''),person=(p.target||'')+' '+(p.detail||''),terms=(p.pairs||[]).map(x=>x.condition+' '+x.benefit).join(' ');let score=g.reduce((n,v)=>n+(title.includes(v)?5:0)+(person.includes(v)?3:0)+(terms.includes(v)?1:0),0);for(let id of identities)if((title+person+terms).includes(id))score+=9;if(p.title.includes(q))score+=15;return {...p,score}}).filter(p=>p.score>0).sort((a,b)=>b.score-a.score).slice(0,12)}
function search(){let q=$('question').value.trim();if(!q&&!identity().length){$('question').focus();return}hits=rank(q,$('region').value,$('target').value,identity());$('result-count').textContent=hits.length?'显示相关度最高的 '+hits.length+' 条候选政策':'';$('results').innerHTML=hits.length?hits.map((p,i)=>'<article class="result-card"><h3>'+esc(p.title)+'</h3><div class="meta"><span class="tag">'+esc(p.type)+'</span>'+esc(p.agency)+' · '+esc(p.status||'时效待核实')+'</div><p><b>适用对象：</b>'+esc(p.detail||p.target||'未注明')+'</p><p><b>申领截止：</b>'+esc(p.deadline||'未注明')+'</p><button class="inspect" data-index="'+i+'">核对这项政策的条件</button></article>').join(''):'未找到相关政策。可调整地区、身份或输入更具体的补贴名称。';selected=null;hasSearched=true;showStep(2)}
function review(index){selected=hits[index];if(!selected)return;let p=selected,parts=(p.pairs||[]);$('review').innerHTML='<h3 class="review-title">'+esc(p.title)+'</h3><p class="meta">'+esc(p.agency)+' · '+esc(p.status||'时效待核实')+'</p><p><b>适用对象：</b>'+esc(p.detail||p.target||'未注明')+'</p><p><b>申领截止：</b>'+esc(p.deadline||'未注明')+'</p>'+(parts.length?parts.map((x,i)=>'<div class="review-row"><b>第 '+(i+1)+' 组条件</b><p>'+esc(x.condition||'政策未明确')+'</p><p><b>对应支持：</b>'+esc(x.benefit||'政策未明确')+'</p><label for="check'+i+'">你的情况</label><select class="selfcheck" id="check'+i+'"><option value="unknown">还不确定</option><option value="yes">我认为符合</option><option value="no">我认为不符合</option></select></div>').join(''):'<p>抽取结果未列出具体条件，请核对政策原文。</p>')+'<div id="review-status" class="review-summary">这些选择仅用于整理待核对信息，不构成资格认定。</div>'+(safeUrl(p.url)?'<p><a href="'+esc(p.url)+'" target="_blank" rel="noopener">查看政策原文</a></p>':'');$('answer').hidden=true;showStep(3)}
$('go').onclick=search;$('back1').onclick=()=>showStep(1);$('back2').onclick=()=>showStep(2);document.querySelectorAll('.step').forEach(b=>b.onclick=()=>{let n=Number(b.dataset.step);showStep(n)});$('results').onclick=e=>{let b=e.target.closest('.inspect');if(b)review(Number(b.dataset.index))};$('review').onchange=e=>{if(!e.target.classList.contains('selfcheck'))return;let all=[...document.querySelectorAll('.selfcheck')],yes=all.filter(x=>x.value==='yes').length,no=all.filter(x=>x.value==='no').length,unknown=all.length-yes-no;$('review-status').textContent='自查记录：认为符合 '+yes+' 组、不符合 '+no+' 组、尚不确定 '+unknown+' 组。请逐项核对政策原文，最终资格以主管部门审核为准。'};
$('ask').onclick=async()=>{if(!selected)return;$('answer').hidden=false;if(!window.POLICY_API_URL){$('answer').textContent='模型服务尚未配置。请先依据上方条件和政策原文核对；网站目前不会生成资格结论。';return}let b=$('ask');b.disabled=true;$('answer').textContent='正在依据政策证据生成回答…';try{let q=$('question').value.trim()+'；当前身份：'+identity().join('、');let r=await fetch(window.POLICY_API_URL.replace(/\/$/,'')+'/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:q,region:$('region').value,target:$('target').value})});let x=await r.json();if(!r.ok)throw Error(x.error||'问答失败');$('answer').textContent=x.answer||'模型未返回回答'}catch(e){$('answer').textContent='问答失败：'+e.message}finally{b.disabled=false}};
fetch('./policies.json').then(r=>{if(!r.ok)throw Error('数据加载失败');return r.json()}).then(x=>{policies=x;buildRegions();$('meta').textContent='已收录 '+x.length+' 条可检索政策'}).catch(e=>$('meta').textContent=e.message);
