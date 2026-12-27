/* Adult dose per unit activity for diagnostic radiopharmaceuticals.
   e = effective dose, mSv/MBq. o = organ with the highest listed dose, d = its absorbed dose, mGy/MBq. */
(function(root){
  const I="ICRP 128",L="FDA label";
  const DRUGS=[
    ["tc-bone","Tc-99m MDP or HDP (bone)",.0049,"Bladder wall",.047,I],
    ["tc-mibi-r","Tc-99m sestamibi, rest",.0090,"Gallbladder wall",.039,I],
    ["tc-mibi-s","Tc-99m sestamibi, stress",.0079,"Gallbladder wall",.033,I],
    ["tc-tetro-r","Tc-99m tetrofosmin, rest",.0080,"Gallbladder wall",.036,I],
    ["tc-tetro-s","Tc-99m tetrofosmin, stress",.0069,"Gallbladder wall",.027,"ICRP 106"],
    ["tc-maa","Tc-99m MAA (lung perfusion)",.011,"Lungs",.066,I],
    ["tc-mag3","Tc-99m MAG3 (renal)",.0070,"Bladder wall",.11,I],
    ["tc-dmsa","Tc-99m DMSA (renal cortex)",.0088,"Kidneys",.18,I],
    ["tc-hida","Tc-99m mebrofenin or disofenin (HIDA)",.017,"Gallbladder wall",.11,"ICRP 106"],
    ["tc-o4","Tc-99m pertechnetate, no blocking",.013,"Upper large intestine wall",.056,I],
    ["tc-rbc","Tc-99m red blood cells",.0070,"Heart wall",.023,I],
    ["tc-wbc","Tc-99m white blood cells",.011,"Spleen",.15,"ICRP 80"],
    ["f-fdg","F-18 FDG",.019,"Bladder wall",.13,I],
    ["f-dcfpyl","F-18 piflufolastat (Pylarify)",.0116,"Kidneys",.123,L],
    ["ga-tate","Ga-68 dotatate (Netspot)",.021,"Spleen",.109,L],
    ["cu-tate","Cu-64 dotatate (Detectnet)",.032,"Liver",.161,L],
    ["i-datscan","I-123 ioflupane (DaTscan)",.0213,"Striata (brain)",.23,L],
    ["in-octreo","In-111 pentetreotide (octreotide)",.054,"Spleen",.57,"ICRP 106"],
    ["tl-201","Tl-201 thallous chloride",.14,"Kidneys",.48,"ICRP 106"]
  ].map(([id,name,e,o,d,src])=>({id,name,e,o,d,src}));
  const BACKGROUND=3.1; // mSv per year, average US natural background (NCRP 160)
  const dose=(id,mbq)=>{const r=DRUGS.find(x=>x.id===id);return {drug:r,eff:r.e*mbq,organ:r.d*mbq,years:r.e*mbq/BACKGROUND}};
  root.DOSE={DRUGS,BACKGROUND,dose};
})(typeof window!=="undefined"?window:globalThis);
