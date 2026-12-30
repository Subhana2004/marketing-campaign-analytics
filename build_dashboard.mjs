import fs from "node:fs/promises";
import path from "node:path";
import { Workbook, SpreadsheetFile } from "@oai/artifact-tool";

const root=process.argv[2]??process.cwd(), output=path.join(root,"outputs");
const data=JSON.parse(await fs.readFile(path.join(output,"dashboard_data.json"),"utf8"));
const m=data.summary, wb=Workbook.create({defaultFont:"Helvetica Neue"});
const dash=wb.worksheets.add("Dashboard"), camp=wb.worksheets.add("Campaigns"), daily=wb.worksheets.add("Daily"), source=wb.worksheets.add("Source");
const color="#233B50", blue="#336B87", pale="#E7F0F4", amber="#FFF1C9";
const count="#,##0", cost="#,##0.000", smallcost="0.00000", percent="0.00%", factor='0.00"x"';
function cell(s,a,v){s.getRange(a).values=[[v]]}
function formula(s,a,f){s.getRange(a).formulas=[[f]]}
function width(s,a,w){s.getRange(a).format.columnWidth=w}
function title(s,name,tab,end){s.showGridLines=false; width(s,"A:A",2.83203125);cell(s,"B2",name);cell(s,"B3",tab);
  s.getRange("B2").format.font={name:"Helvetica Neue",size:14,bold:true,color};s.getRange(`B2:${end}2`).format.borders={bottom:{style:"thin",color:blue}};
  s.getRange("B3").format.font={size:10,italic:true,color:"#4A687B"}}
function header(s,r){s.getRange(r).format={fill:color,font:{name:"Helvetica Neue",bold:true,color:"#FFFFFF",size:10},horizontalAlignment:"center",verticalAlignment:"center",wrapText:true,rowHeight:28}}
function section(s,r,label){cell(s,r.split(":")[0],label);s.getRange(r).format={fill:pale,font:{name:"Helvetica Neue",bold:true,color,size:10},rowHeight:18}}
function body(s,range){s.getRange(range).format.font={name:"Helvetica Neue",size:10};s.getRange(range).format.rowHeight=14;s.getRange(range).format.verticalAlignment="center"}
function num(s,range,fmt){s.getRange(range).setNumberFormat(fmt);s.getRange(range).format.horizontalAlignment="right"}
function strings(s,r){s.getRange(r).setNumberFormat("@")}
function setChart(chart,title,fmt,left,right,legend=false,line=false){
 chart.setPosition(left,right);chart.title=title;chart.titleTextStyle.fontSize=12;chart.titleTextStyle.typeface="Helvetica Neue";
 chart.hasLegend=legend; if(legend)chart.legend={position:"top",textStyle:{typeface:"Helvetica Neue",fontSize:10}};
 chart.xAxis={axisType:"textAxis",textStyle:{typeface:"Helvetica Neue",fontSize:10},majorGridlines:null,minorGridlines:null};
 chart.yAxis={numberFormatCode:fmt,numberFormatSourceLinked:false,textStyle:{typeface:"Helvetica Neue",fontSize:10},majorGridlines:{fill:"#E7E7E7",width:1},minorGridlines:null};
 chart.series.items.forEach((s,i)=>{s.fill=i===0?color:blue;if(line)s.line={fill:i===0?color:blue,width:2,style:"solid"}});
}

title(camp,"Campaign performance by attributed impression cohort","Campaigns","P");
const n=data.campaign.length-1, start=9, end=start+n-1, total=end+1;
cell(camp,"B5","SQL-aggregated source counts. Campaigns are ranked by observed transformed cost.");
cell(camp,"B6","Thresholds control comparison eligibility and flags. No real currency/ROI is available.");
camp.getRange("B5:N6").format.font={size:10,italic:true,color:"#4A687B"};
const labels=["Campaign ID","Impressions","Clicks","Cost (transformed)","Attributed conversions","CTR","Conversions / impressions","Cost / click","Cost / attrib. conv.","Cost share","Attrib. conv. share","Relative CPA","Review flag"];
camp.getRange("B8:N8").values=[labels];header(camp,"B8:N8");
width(camp,"B:B",15);width(camp,"C:D",15);width(camp,"E:F",18);width(camp,"G:G",12);width(camp,"H:J",18);width(camp,"K:M",16);width(camp,"N:N",24);width(camp,"O:O",32);width(camp,"P:P",14);
const rows=data.campaign.slice(1).map(r=>r.slice(0,5));
camp.getRange(`B${start}:F${end}`).values=rows;
strings(camp,`B${start}:B${end}`);
const calc=rows.map((_,i)=>{let r=start+i;return [
 `=IFERROR(D${r}/C${r},"n.a.")`,`=IFERROR(F${r}/C${r},"n.a.")`,
 `=IFERROR(E${r}/D${r},"n.a.")`,`=IFERROR(E${r}/F${r},"n.a.")`,
 `=IFERROR(E${r}/$E$${total},"n.a.")`,`=IFERROR(F${r}/$F$${total},"n.a.")`,
 `=IFERROR(J${r}/$J$${total},"n.a.")`,
 `=IF(OR(C${r}<$P$5,F${r}<$P$6),"Insufficient sample",IF(M${r}>=$P$7,"Investigate",IF(M${r}<=$P$8,"Efficient candidate","Monitor")))`]});
camp.getRange(`G${start}:N${end}`).formulas=calc;
body(camp,`B${start}:N${total}`);num(camp,`C${start}:D${total}`,count);num(camp,`E${start}:E${total}`,cost);num(camp,`F${start}:F${total}`,count);
num(camp,`G${start}:H${total}`,percent);num(camp,`I${start}:J${total}`,smallcost);num(camp,`K${start}:L${total}`,percent);num(camp,`M${start}:M${total}`,factor);
cell(camp,`B${total}`,"Portfolio total");
for(let c of ["C","D","E","F"])formula(camp,`${c}${total}`,`=SUM(${c}${start}:${c}${end})`);
for(let [c,f] of Object.entries({G:`=IFERROR(D${total}/C${total},"n.a.")`,H:`=IFERROR(F${total}/C${total},"n.a.")`,I:`=IFERROR(E${total}/D${total},"n.a.")`,J:`=IFERROR(E${total}/F${total},"n.a.")`,K:`=SUM(K${start}:K${end})`,L:`=SUM(L${start}:L${end})`}))formula(camp,`${c}${total}`,f);
camp.getRange(`B${total}:N${total}`).format.fill=pale;camp.getRange(`B${total}:N${total}`).format.font.bold=true;
section(camp,"O4:P4","Review controls");
camp.getRange("O5:P8").values=[["Minimum impressions",10000],["Minimum attributed conversions",10],["Investigate if CPA multiple ≥",1.5],["Efficient candidate if CPA multiple ≤",0.75]];
camp.getRange("P5:P8").format.fill=amber;camp.getRange("P7:P8").setNumberFormat(factor);
section(camp,"O10:P10","Comparison results");
camp.getRange("O11:O14").values=[["Campaigns"],["Eligible campaigns"],["Investigate"],["Efficient candidates"]];
formula(camp,"P11",`=COUNTA(B${start}:B${end})`);
formula(camp,"P12",`=COUNTIF(N${start}:N${end},"Investigate")+COUNTIF(N${start}:N${end},"Efficient candidate")+COUNTIF(N${start}:N${end},"Monitor")`);
formula(camp,"P13",`=COUNTIF(N${start}:N${end},"Investigate")`);
formula(camp,"P14",`=COUNTIF(N${start}:N${end},"Efficient candidate")`);
num(camp,"P11:P14",count);
camp.getRange(`N${start}:N${end}`).conditionalFormats.addCustom(`=N${start}="Investigate"`,{fill:"#FCE8E4",font:{color:"#8D3026"}});
camp.getRange(`N${start}:N${end}`).conditionalFormats.addCustom(`=N${start}="Efficient candidate"`,{fill:"#E4F1EA",font:{color:"#28523B"}});
camp.freezePanes.freezeRows(8);

title(daily,"Daily impression and conversion performance","Daily","I");
cell(daily,"B5","Relative days from first observed impression. Day 6 is partial.");
daily.getRange("B5:I5").format.font={size:10,italic:true,color:"#4A687B"};
width(daily,"B:B",13);width(daily,"C:F",19);width(daily,"G:I",17);
daily.getRange("B7:I7").values=[["Relative day","Impressions","Clicks","Cost (transformed)","Attributed conversions","CTR","Conversions / impressions","CPA (transformed)"]];
header(daily,"B7:I7");
const drows=data.daily.slice(1).map(r=>r.slice(0,5));const dEnd=7+drows.length;
daily.getRange(`B8:F${dEnd}`).values=drows;
daily.getRange(`G8:I${dEnd}`).formulas=drows.map((_,i)=>{let r=i+8;return[`=IFERROR(D${r}/C${r},"n.a.")`,`=IFERROR(F${r}/C${r},"n.a.")`,`=IFERROR(E${r}/F${r},"n.a.")`]});
body(daily,`B8:I${dEnd}`);num(daily,`C8:D${dEnd}`,count);num(daily,`E8:E${dEnd}`,cost);num(daily,`F8:F${dEnd}`,count);num(daily,`G8:H${dEnd}`,percent);num(daily,`I8:I${dEnd}`,smallcost);

title(dash,"Marketing campaign performance and budget efficiency","Dashboard","M");
width(dash,"B:B",31);width(dash,"C:C",18);width(dash,"D:F",13);width(dash,"G:G",3);width(dash,"H:H",23);width(dash,"I:M",14);
cell(dash,"B5","First Criteo time-ordered shard; relative days 1–6, last day partial.");
dash.getRange("B5:M5").format.font={size:10,italic:true,color:"#4A687B"};
section(dash,"B7:C7","Portfolio totals");section(dash,"H7:M7","Campaign review");
const metricRows=[["Impressions",`=Campaigns!C${total}`,count],["Clicks",`=Campaigns!D${total}`,count],["CTR",`=Campaigns!G${total}`,percent],["Unique attributed conversions",`=Campaigns!F${total}`,count],["Attributed conversion rate",`=Campaigns!H${total}`,percent],["Cost (transformed units)",`=Campaigns!E${total}`,cost],["Cost / attributed conversion",`=Campaigns!J${total}`,smallcost]];
metricRows.forEach(([l,f,fmt],i)=>{let r=i+8;cell(dash,`B${r}`,l);formula(dash,`C${r}`,f);num(dash,`C${r}`,fmt)});
dash.getRange("B8:C14").format.rowHeight=18;dash.getRange("C8:C14").format.font.bold=true;
for(let [i,label,link] of [[8,"Campaigns","P11"],[9,"Eligible for review","P12"],[10,"Investigate (high relative CPA)","P13"],[11,"Efficient candidates","P14"]]){
 cell(dash,`H${i}`,label);formula(dash,`M${i}`,`=Campaigns!${link}`);num(dash,`M${i}`,count);dash.getRange(`H${i}:L${i}`).format.font={size:10,color};}
dash.getRange("H8:M11").format.rowHeight=18;dash.getRange("M8:M11").format.font.bold=true;
cell(dash,"H13","Review the highest-cost campaigns first.");
cell(dash,"H14","Compare within the observed sample, not real ROI.");
dash.getRange("H13:M14").format.font={size:10,italic:true,color:"#4A687B"};

section(dash,"B16:F16","Traffic over time");section(dash,"H16:M16","Cost and attributed conversion share");
const dch=dash.charts.add("line",{});let ds=dch.series.add("Impressions");ds.categoryFormula=`'Daily'!$B$8:$B$${dEnd}`;ds.formula=`'Daily'!$C$8:$C$${dEnd}`;
setChart(dch,"Daily impressions",count,"B17","F30",false,true);
const sch=dash.charts.add("bar",{});for(const [name,col] of [["Cost share","K"],["Attributed conversion share","L"]]){
 let s=sch.series.add(name);s.categoryFormula="'Campaigns'!$B$9:$B$18";s.formula=`'Campaigns'!$${col}$9:$${col}$18`;
}
setChart(sch,"Ten costliest campaigns by share",percent,"H17","M30",true,false);
section(dash,"B32:F32","Top ten campaigns by transformed cost");
dash.getRange("B33:F33").values=[["Campaign ID","Cost (transformed)","Attributed conversions","CPA (transformed)","Relative CPA"]];header(dash,"B33:F33");
for(let i=0;i<10;i++){let row=34+i, c=start+i;for(let [d,b] of [["B","B"],["C","E"],["D","F"],["E","J"],["F","M"]])formula(dash,`${d}${row}`,`=Campaigns!${b}${c}`)}
body(dash,"B34:F43");num(dash,"C34:C43",cost);num(dash,"D34:D43",count);num(dash,"E34:E43",smallcost);num(dash,"F34:F43",factor);
section(dash,"H32:M32","Decision notes");
cell(dash,"H34","High CPA is a review signal, not proof of inefficiency.");
cell(dash,"H36","Check audience mix, objectives and attribution windows.");
cell(dash,"H38","Test budget changes before reallocating spend.");
cell(dash,"H40","Source is anonymized and sub-sampled.");
cell(dash,"H41","Cost is transformed. Currency ROI is unavailable.");
dash.getRange("H34:M41").format.font={size:10,color:"#4A687B"};

title(source,"Source, metric definitions and data checks","Source","D");
width(source,"B:B",39);width(source,"C:C",31);width(source,"D:D",76);
section(source,"B5:D5","Source and scope");
const rowsS=[
["Publisher","Criteo AI Lab","Criteo Attribution Modeling for Bidding dataset."],
["Dataset","https://huggingface.co/datasets/criteo/criteo-attribution-dataset","CC BY-NC-SA 4.0. Data are sampled and anonymized."],
["Input file","First converted Parquet shard","0.parquet; 2,850,000 impressions; elapsed timestamp 0–462194 seconds."],
["Reporting period","Relative days 1–6","Daily grouping uses floor(timestamp/86400)+1. Day 6 is partial."],
["Impressions and clicks","Row count and sum(click)","CTR = clicks / impressions."],
["Attributed conversions","One unique conversion_id","Requires conversion=1, attribution=1, conversion_id≥0. Latest observed attributed impression gets credit."],
["Conversion rate","Attributed conversions / impressions","Impression-denominator rate, not click-to-order rate."],
["Transformed cost","Sum of per-impression cost","Publisher states it is transformed, not actual monetary cost."],
["Transformed CPA","Transformed cost / attributed conversions","Undefined when no attributed conversion; shown as n.a."],
["Relative CPA","Campaign CPA / portfolio CPA","Compare only eligible campaigns. Relative ranking is observational."],
["Review threshold","10,000 impressions and 10 conversions","Editable on Campaigns; investigate ≥1.5x; efficient candidate ≤0.75x."],
["ROI / ROAS","Not available","No genuine spend or revenue given. Do not interpret cost values as currency."]
];
source.getRange("B6:D17").values=rowsS;body(source,"B6:D17");source.getRange("B6:D17").format.wrapText=true;source.getRange("B6:D17").format.rowHeight=29;
section(source,"B19:D19","Independent reconciliation");
source.getRange("B20:D20").values=[["Control","Actual input / independent check","Reconciliation"]];header(source,"B20:D20");
const audits=[["Raw impression count",m.impressions,`=IF(C21=Campaigns!C${total},"PASS","CHECK")`],["Raw click count",m.clicks,`=IF(C22=Campaigns!D${total},"PASS","CHECK")`],["Raw transformed cost",m.transformed_cost,`=IF(ABS(C23-Campaigns!E${total})<0.000001,"PASS","CHECK")`],["Unique attributed conversion IDs",m.attributed_conversions,`=IF(C24=Campaigns!F${total},"PASS","CHECK")`],["Attributed impression rows",m.attribution_flagged_impressions,""],["Repeated flagged rows removed",m.duplicate_attribution_rows_removed,`=IF(C25-C26=C24,"PASS","CHECK")`],["Nulls in required source fields",m.null_source_fields,`=IF(C27=0,"PASS","CHECK")`]];
audits.forEach(([l,v,f],i)=>{let r=21+i;cell(source,`B${r}`,l);cell(source,`C${r}`,v);if(f)formula(source,`D${r}`,f)});
num(source,"C21:C27",count);num(source,"C23",cost);body(source,"B21:D27");
source.getRange("D21:D27").conditionalFormats.addCustom('=D21="CHECK"',{fill:"#FCE8E4",font:{color:"#8D3026"}});

wb.worksheets.setActiveWorksheet("Dashboard");
wb.recalculate();
const checked=await wb.inspect({kind:"table",range:"Dashboard!B7:M14",include:"values,formulas",tableMaxRows:10,tableMaxCols:12});
console.log(checked.ndjson);
console.log((await wb.inspect({kind:"table",range:`Campaigns!B${total}:M${total}`,include:"values,formulas",tableMaxRows:3,tableMaxCols:12})).ndjson);
console.log((await wb.inspect({kind:"table",range:"Source!B21:D27",include:"values,formulas",tableMaxRows:10,tableMaxCols:4})).ndjson);
console.log((await wb.inspect({kind:"match",searchTerm:"#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!",options:{useRegex:true,maxResults:100},summary:"final formula error scan"})).ndjson);
const orig=camp.getRange("P13").values[0][0];cell(camp,"P5",100000000);wb.recalculate();if(camp.getRange("P13").values[0][0]!==0)throw Error("Control recalculation failure");cell(camp,"P5",10000);wb.recalculate();if(camp.getRange("P13").values[0][0]!==orig)throw Error("Restore failure");
for(let [sheet,range,label] of [[dash,"A1:M44","dashboard_preview"],[camp,"A1:P19","campaigns_preview"],[daily,"A1:I14","daily_preview"],[source,"A1:D27","source_preview"]]){
 const preview=await wb.render({sheetName:sheet.name,range,scale:1,format:"png"});await fs.writeFile(path.join(output,label+".png"),new Uint8Array(await preview.arrayBuffer()));
}
const xlsx=await SpreadsheetFile.exportXlsx(wb);await xlsx.save(path.join(output,"Marketing_Campaign_Dashboard.xlsx"));
console.log("Workbook exported");
