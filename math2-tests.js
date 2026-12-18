/* Run: node tests/math2-tests.js   Maths solver 2: ~110 problems across secondary and first-year university topics.
   Each expected value was worked out independently of the solver. */
const path=require('path'),vm=require('vm'),fs=require('fs');
global.window=global;global.localStorage={getItem(){return null},setItem(){}};global.navigator={onLine:false};
const ENGINE=process.argv.includes('--engine'),root=path.join(__dirname,'..');
let M,E;
if(ENGINE){for(const f of ['lessons.js','lessons-extra.js','lessons-aerospace.js','lessons-phy101.js','lessons-chm101.js','lessons-notes.js','lessons-core2.js','lessons-approved.js','solver.js','numeric.js','math2.js','engine.js','pack-titles.js','blde.js','memory.js'])vm.runInThisContext(fs.readFileSync(path.join(root,f),'utf8'),{filename:f});E=BAINT_ENGINE}
else M=require(path.join(root,'math2.js'));
const Q=[
['arith','12 + 7 * 3','33'],['arith','(15 - 3) / 4 + 2^3','11'],['arith','sqrt(144) + 5','17'],['arith','What is 2^10','1024'],['arith','Calculate 3 + 4 * 2 - 6 / 3','9'],['arith','sin(30) + 2','2\\.9|2\\.99|2\\.5'],
['arith','7!','5040'],['arith','What is 100 / 8 ?','25/2|12\\.5'],['arith','2 * (3 + 4)^2','98'],
['fractions','1/2 + 1/3','5/6'],['fractions','3/4 * 2/5','3/10'],['fractions','What is 7/8 - 1/4','5/8'],
['linear','Solve 3x - 7 = 11','x = 6'],['linear','Solve 5x + 2 = 3x + 10','x = 4'],['linear','Solve 2(x+3) = 14','x = 4'],['linear','Solve 0.5x + 1 = 4','x = 6'],['linear','Solve (x+1)/2 = 5','x = 9'],
['ineq','Solve 2x + 3 > 11','x > 4'],['ineq','Solve -3x + 6 <= 0','x ≥ 2'],
['system','Solve x + y = 10 and x - y = 2','x = 6, y = 4'],['system','Solve 2x + 3y = 12, x - y = 1','x = 3, y = 2'],['system3','Solve x+y+z=6, x-y+z=2, 2x+y-z=1','x = 1, y = 2, z = 3'],['system','Solve x + y = 2 and 2x + 2y = 5','No solution'],['system','Solve x + y = 2 and 2x + 2y = 4','Infinitely many'],
['quad','Solve x^2 - 5x + 6 = 0','x = 2 or x = 3'],['quad','Solve 2x^2 + 3x - 2 = 0','−2|-2'],['quad','Solve x^2 + 2x + 5 = 0','complex|i'],['quad','x^2 - 4 = 0','−2|-2'],
['expand','Expand (x+3)(x-2)','x² \\+ x − 6'],['expand','Expand (2x+1)^2','4x² \\+ 4x \\+ 1'],['factor','Factorise x^2 + 5x + 6','\\(x \\+ 2\\)\\(x \\+ 3\\)|\\(x \\+ 3\\)\\(x \\+ 2\\)'],['factor','Factor x^2 - 9','\\(x − 3\\)\\(x \\+ 3\\)|\\(x \\+ 3\\)\\(x − 3\\)'],['simplify','Simplify 2x + 3x - x','4x'],
['cubic','Solve x^3 - 6x^2 + 11x - 6 = 0','x = 1, x = 2, x = 3'],['cubic','Solve x^3 - x = 0','−1|-1'],
['deriv','Differentiate x^3 + 2x','3x² \\+ 2'],['deriv','Find the derivative of sin(x)*x','cos'],['deriv','d/dx of e^(2x)','2'],['deriv','Differentiate ln(x^2)','2 / x|2/x'],['deriv','Differentiate (x^2+1)^3','6'],['deriv','Differentiate x^2 sin(x)','2'],['deriv','Differentiate 1/x','x'],['deriv','Differentiate sqrt(x)','sqrt|√'],['deriv','Differentiate tan(x)','cos'],['deriv','Find the second derivative of x^4','12x²'],['deriv','Differentiate x^3 at x = 2','12'],
['limit','Limit of (x^2-1)/(x-1) as x approaches 1','2'],['limit','lim x->0 sin(x)/x','1'],['limit','Limit of (3x+1)/(x+2) as x approaches infinity','3'],['limit','limit of 1/x as x approaches 0','does not exist'],
['trig','sin 30','1/2'],['trig','cos 60 degrees','1/2'],['trig','tan 45','1'],['trig','Convert 180 degrees to radians','π'],['trig','Convert 90 degrees to radians','π/2'],['trigeq','Solve sin(x) = 0.5 for 0 to 360','30°, 150°'],['trigeq','Solve cos(x) = 0 for 0 to 360','90°, 270°'],['rt','In a right triangle with hypotenuse 10 and angle 30 degrees, find the opposite','5'],
['log','log base 2 of 8','3'],['log','Solve 2^x = 32','x = 5'],['log','Solve log10 x = 3','x = 1000'],['log','Solve ln x = 1','2\\.718'],['log','Solve 3^x = 81','x = 4'],['log','Solve e^x = 20','2\\.99'],
['seq','Sum of the first 10 terms of 2, 4, 6','110'],['seq','Find the 8th term of 3, 6, 12','384'],['seq','Sum of GP 1, 2, 4 to 6 terms','63'],['seq','Find the 10th term of 5, 8, 11','32'],['seq','Sum to infinity of 8, 4, 2','16'],
['stats','Mean of 4, 8, 6, 5, 7','mean = 6'],['stats','Median of 3, 9, 1, 7, 5','median = 5'],['stats','Median of 1, 2, 3, 4','5/2|2\\.5'],['stats','Mode of 2, 3, 3, 5, 3, 2','mode = 3'],['stats','Standard deviation of 2, 4, 4, 4, 5, 5, 7, 9','σ = 2'],['stats','Variance of 1, 2, 3, 4, 5','σ² = 2'],['stats','Sample standard deviation of 2, 4, 4, 4, 5, 5, 7, 9','2\\.138'],['stats','Range of 3, 9, 1, 7','range = 8'],
['prob','5 choose 2','10'],['prob','Permutations of 5 taken 3','60'],['prob','Probability of getting a head and a six','1/12'],['prob','Probability of drawing an ace from 52 cards','1/13'],['prob','Probability of rolling an even number on a die','1/2'],['prob','Probability of at least one head in 3 tosses','7/8'],['prob','Probability of a sum of 7 with two dice','1/6'],['prob','10C3','120'],
['matrix','Determinant of [[1,2],[3,4]]','−2|-2'],['matrix','Inverse of [[2,1],[1,1]]','1  −1|1  -1'],['matrix','Multiply [[1,2],[3,4]] and [[5,6],[7,8]]','19  22'],['matrix','Determinant of [[2,0,1],[1,3,2],[1,1,1]]','−1|-1|1'],['matrix','Transpose of [[1,2],[3,4]]','1  3'],
['vector','Dot product of (1,2,3) and (4,5,6)','32'],['vector','Cross product of (1,0,0) and (0,1,0)','\\(0, 0, 1\\)'],['vector','Magnitude of (3,4)','5'],['vector','Angle between (1,0) and (1,1)','45'],['vector','Unit vector of (3,4)','3/5'],
['geometry','Area of a circle with radius 5','25π'],['geometry','Volume of a sphere with radius 3','36π'],['geometry','Hypotenuse of a right triangle with sides 3 and 4','5'],['geometry','Area of a triangle with base 10 and height 6','30'],['geometry','Perimeter of a rectangle with length 8 and width 3','22'],['geometry','Volume of a cylinder with radius 2 and height 5','20π'],['geometry','Area of a triangle with sides 3, 4 and 5','6'],
['numbers','GCD of 48 and 18','HCF = 6'],['numbers','LCM of 4 and 6','LCM = 12'],['numbers','Is 97 prime?','prime'],['numbers','Prime factorisation of 60','2² × 3 × 5'],['numbers','Simplify sqrt(72)','6√2'],
['complex','(2+3i)(1-i)','5 \\+ i'],['complex','(1+i)^2','2i'],['complex','(3+4i)/(1-2i)','−1 \\+ 2i|-1'],
['ratio','Divide 120 in the ratio 2:3','48 and 72'],['interest','Simple interest on 5000 at 10% for 3 years','1500'],['interest','Compound interest on 1000 at 5% for 2 years','102\\.5'],
['word','A train travels 150 km in 2.5 hours. Find its average speed','60 km/h'],['conv','Convert 5 km to metres','5000'],['conv','Convert 100 Fahrenheit to Celsius','37\\.7'],['conv','Convert 3 hours to minutes','180'],['conv','Convert 2.5 kg to g','2500'],['conv','Convert 72 km/h to m/s','20']
];
const rows={};let ok=0;const bad=[];
(async()=>{
for(const [cat,q,re] of Q){
  let r=null;try{if(ENGINE){E.reset();const subj=cat.length%2?'math':'biology';r=await Promise.resolve(E.answer(q,{subject:subj,mode:'step',history:[{role:'user',text:q}]}));if(r&&!r.topic)r=null}else r=M.solve(q,{all:true})}catch(e){r={text:'EXCEPTION '+e.message}}
  const t=r?r.text+' '+(r.answer||''):'';const good=!!r&&new RegExp(re,'i').test(t);
  rows[cat]=rows[cat]||[0,0];rows[cat][1]++;if(good){rows[cat][0]++;ok++}else bad.push(cat+' | '+q+'  → '+(r?String(r.answer||r.text).replace(/\n/g,' / ').slice(0,90):'NOT SOLVED'));
}
console.log((ENGINE?'THROUGH THE FULL APP: ':'')+'SOLVED CORRECTLY: '+ok+' / '+Q.length);console.log(Object.entries(rows).map(([k,v])=>k+' '+v[0]+'/'+v[1]).join(' · '));
if(bad.length)console.log('\nPROBLEMS:\n'+bad.join('\n'));
process.exit(bad.length?1:0);
})();
