// Run with node scanner.test.cjs. All data below is synthetic.
const fs=require("fs"),assert=require("assert/strict");
const html=fs.readFileSync(require('node:path').join(__dirname,'index.html'),'utf8'),src=html.split('<script>')[1].split('</script>')[0];
new Function(src);
const {valid,clockwise,full,mapping,pixels,pdfBlob}=new Function(src.slice(src.indexOf('function full()'),src.indexOf('const MAX='))+';return {valid,clockwise,full,mapping,pixels,pdfBlob}')();
const eq=(a,b)=>assert(Math.abs(a-b)<1e-8);
assert(valid(full()));assert(!valid([[0,0],[1,1],[1,0],[0,1]]));assert(!valid([[0,0],[0,0],[1,1],[0,1]]));
let seed=42;
const random=()=> (seed=(seed*16807)%2147483647)/2147483647;
for (let i=0;i<500;i++) {
 const p=()=>random()*.3,q=[[p(),p()],[1-p(),p()],[1-p(),1-p()],[p(),1-p()]];assert(valid(q));
 const [a,b,c,d,e,f,g,h]=mapping(q);
 full().forEach(([x,y],k)=>{eq((a*x+b*y+c)/(g*x+h*y+1),q[k][0]);eq((d*x+e*y+f)/(g*x+h*y+1),q[k][1])});
 const roundtrip=clockwise(clockwise(clockwise(clockwise(q))));
 roundtrip.flat().forEach((x,j)=>eq(x,q.flat()[j]))
}
const im=Uint8ClampedArray.from([30,200,100,255,255,255,255,255,40,80,0,255,0,0,0,255]),out=new Uint8ClampedArray(im.length);
pixels(im,2,2,out,2,2,full(),'original');assert.deepEqual(im,out);
pixels(im,2,2,out,2,2,full(),'mono');assert.equal(out[0],out[1]);assert.equal(out[0],out[2]);assert.equal(out[3],255);
pixels(im,2,2,out,2,2,full(),'clean');assert(out[0]<im[0]);assert(out[1]>im[1]);
assert(!/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|eval)\b/.test(src));assert(html.includes("connect-src 'none'"));
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
for (const match of src.matchAll(/\$\('([^']+)'\)/g))assert(ids.includes(match[1]),match[1]);
console.log('PASS 500 crop and rotation cases, invalid crops, identity, grayscale, contrast, privacy and ID checks');
// Exercise the PDF writer with binary stream markers and independent page sizes.
// These fixtures validate the container, not JPEG decoding.
async function verifyPDF(n) {
  const pages = Array.from({length:n}, (_,i) => ({
    jpg:new Blob([Uint8Array.of(255,216,i,0,255,217)],{type:'image/jpeg'}),
    w:i%2 ? 480 : 320, h:i%2 ? 320 : 480
  }));
  const file=pdfBlob(pages);
  assert.equal(file.type,'application/pdf');
  const pdf=Buffer.from(await file.arrayBuffer()).toString('latin1');
  assert(pdf.startsWith('%PDF-1.4'));
  const xref=Number(pdf.match(/startxref\n(\d+)\n%%EOF/)[1]);
  const rows=pdf.slice(xref).split('\n');
  assert.equal(rows[0],'xref');
  assert.equal(rows[1],'0 '+(3*n+3));
  for (let j=1;j<3*n+3;j++) {
    const pos=Number(rows[2+j].slice(0,10));
    assert(pdf.startsWith(j+' 0 obj\n',pos));
  }
  assert.equal((pdf.match(/\/Type \/Page /g)||[]).length,n);
  const sizes=Array.from(pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g));
  assert.equal(sizes.length,n);
  for(let i=0;i<n;i++) {
    assert.equal(+sizes[i][1],i%2 ? 792 : 528);
    assert.equal(+sizes[i][2],i%2 ? 528 : 792);
    assert(pdf.includes(Buffer.from([255,216,i,0,255,217]).toString('latin1')));
  }
  console.log('PASS',n,'PDF page(s), dimensions, binary streams and offsets');
}
assert.throws(()=>pdfBlob([]));
Promise.all([1,2,6].map(verifyPDF)).catch(err=>{console.error(err);process.exitCode=1});
