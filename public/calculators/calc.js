/* Aegis calculators: data and math only (no page code), so it can be tested in Node.
   Half-lives: evaluated values (DDEP / NPL IR 6), rounded.
   gamma (R·cm²/mCi·h) and lead layers (mm: HVL, QVL, TVL, CVL, MVL; broad beam, 15 keV cutoff):
   Smith DS, Stabin MG. Health Phys 102(3):271-291, 2012, Table 1.
   Concrete and steel layers (cm: HVL, TVL): OSHA, Shielding Layer Examples. */
(function(root){
  const MIN=60,H=3600,D=86400,Y=365.25*86400;
  const ISO={
    "Ac-225":{t:9.9,u:"d"},
    "C-11":{t:20.4,u:"min",g:5.86,pb:[4.95,9.46,15.1,28.9,42.5]},
    "Co-57":{t:271.8,u:"d",g:0.563,pb:[0.298,0.533,0.85,2.39,24]},
    "Co-60":{t:5.271,u:"y",g:12.9,pb:[15.6,28.8,45.3,84.7,123],concrete:[6.6,20.8],steel:[2.1,6.9]},
    "Cr-51":{t:27.70,u:"d",g:0.178,pb:[1.92,3.74,6.07,11.8,17.5]},
    "Cs-137":{t:30.05,u:"y",g:3.43,pb:[7.19,13.7,21.8,41.5,60.7],concrete:[4.8,15.7],steel:[1.6,5.3]},
    "Cu-64":{t:12.70,u:"h",g:1.05,pb:[5.11,9.81,16,34.5,68.3]},
    "F-18":{t:109.7,u:"min",g:5.68,pb:[4.95,9.46,15.1,28.9,42.5]},
    "Ga-67":{t:3.261,u:"d",g:0.803,pb:[0.861,2.23,4.8,13.9,34]},
    "Ga-68":{t:67.8,u:"min",g:5.43,pb:[5.12,9.84,16,33.8,61.7]},
    "I-123":{t:13.22,u:"h",g:1.78,pb:[0.0667,0.442,1.12,11.1,27.1]},
    "I-124":{t:4.18,u:"d",g:6.59,pb:[7.2,15.9,30.5,76.5,124]},
    "I-125":{t:59.4,u:"d",g:1.75,pb:[0.0211,0.039,0.0623,0.124,0.193]},
    "I-131":{t:8.02,u:"d",g:2.2,pb:[2.74,5.59,9.93,25.9,45.3]},
    "In-111":{t:2.805,u:"d",g:3.46,pb:[0.257,0.95,1.96,4.82,7.77]},
    "Ir-192":{t:73.83,u:"d",g:4.6,pb:[2.67,5.68,10.5,25.3,42.1]},
    "Lu-177":{t:6.647,u:"d",g:0.181,pb:[0.542,1.19,2.11,4.7,8.46]},
    "Mo-99":{t:2.748,u:"d"},
    "Ra-223":{t:11.43,u:"d"},
    "Sm-153":{t:1.93,u:"d",g:0.481,pb:[0.0876,0.204,0.432,1.67,17.6]},
    "Tc-99m":{t:6.007,u:"h",g:0.795,pb:[0.234,0.535,0.905,1.8,2.7]},
    "Tl-201":{t:3.042,u:"d",g:0.45,pb:[0.258,0.52,0.887,1.94,3.1]},
    "Xe-133":{t:5.247,u:"d",g:0.568,pb:[0.0379,0.0982,0.4,1.35,2.29]},
    "Y-90":{t:2.668,u:"d"},
    "Zr-89":{t:78.4,u:"h",g:6.59,pb:[9.02,18.1,29.9,59.5,89.5]}
  };
  const TIME={s:1,min:MIN,h:H,d:D,y:Y};
  const LEN={cm:1,m:100,mm:0.1,in:2.54,ft:30.48};
  // each group is expressed in one base unit
  const UNITS={
    activity:{label:"Activity",u:{"Ci":3.7e10,"mCi":3.7e7,"µCi":3.7e4,"nCi":37,"TBq":1e12,"GBq":1e9,"MBq":1e6,"kBq":1e3,"Bq":1,"dpm":1/60}},
    equiv:{label:"Dose equivalent",u:{"rem":0.01,"mrem":1e-5,"µrem":1e-8,"Sv":1,"mSv":1e-3,"µSv":1e-6}},
    absorbed:{label:"Absorbed dose",u:{"rad":0.01,"mrad":1e-5,"Gy":1,"cGy":0.01,"mGy":1e-3,"µGy":1e-6}},
    exposure:{label:"Exposure",u:{"R":2.58e-4,"mR":2.58e-7,"µR":2.58e-10,"C/kg":1}}
  };
  const halfLifeSec=k=>ISO[k].t*TIME[ISO[k].u];
  const decay=(a0,t,th)=>a0*Math.pow(2,-t/th);
  const timeTo=(a0,a,th)=>th*Math.log2(a0/a);
  const rateAt=(r1,d1,d2)=>r1*(d1/d2)*(d1/d2);
  const distFor=(r1,d1,r2)=>d1*Math.sqrt(r1/r2);
  const exposureRate=(iso,mCi,cm)=>1000*ISO[iso].g*mCi/(cm*cm); // mR/h

  // Published (thickness cm, transmission) points for an isotope and material
  function curve(iso,mat){
    const i=ISO[iso];
    if(mat==="lead")return [[0,1]].concat(i.pb.map((x,n)=>[x/10,[.5,.25,.1,.01,.001][n]]));
    const [h,t]=i[mat]; return [[0,1],[h,.5],[t,.1],[2*t,.01],[3*t,.001]];
  }
  // Straight line in log(transmission) between points; null past the last one
  function transmission(iso,mat,x){
    const c=curve(iso,mat);
    for(let n=1;n<c.length;n++)if(x<=c[n][0]){
      const f=(x-c[n-1][0])/(c[n][0]-c[n-1][0]);
      return Math.exp(Math.log(c[n-1][1])*(1-f)+Math.log(c[n][1])*f);
    }
    return null;
  }
  function thickness(iso,mat,T){
    if(T>=1)return 0;
    const c=curve(iso,mat);
    for(let n=1;n<c.length;n++)if(T>=c[n][1]*(1-1e-12)){
      const f=Math.log(T/c[n-1][1])/Math.log(c[n][1]/c[n-1][1]);
      return c[n-1][0]+f*(c[n][0]-c[n-1][0]);
    }
    return null;
  }
  const materials=k=>["lead","concrete","steel"].filter(m=>m==="lead"?ISO[k].pb:ISO[k][m]);
  root.CALC={ISO,TIME,LEN,UNITS,halfLifeSec,decay,timeTo,rateAt,distFor,exposureRate,transmission,thickness,materials};
})(typeof window!=="undefined"?window:globalThis);
