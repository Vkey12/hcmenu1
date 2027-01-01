/* The Hidden Creek menu. This is the only place to change dishes, drinks and prices:
   the menu page, the order check on the server and the staff board all read it. */
const MENU=(()=>{
const P=1;
/* [category, [[name, price KES, popular, note, photo, extra search words]]] */
const M=[
 ["Choma or wet fry",[["Mbuzi choma",600,P,"1/4 kg","choma","goat dry fry"],["Mbuzi wet fry",650,0,"1/4 kg","mbuzi-wet","goat"],["Chicken (broiler)",400,P,"","chicken-broiler"],["Chicken (kienyeji)",650,0,"","chicken-kienyeji"],["Beef",550,0,"","beef-wet"],["Fish",750,0,"","fish-dry"]]],
 ["Sharing platters",[["Platter for 2",2000,0,"","lunch-platter"],["Platter for 4",4000,0,"","lunch-platter"]]],
 ["Sides",[["Ugali",50,P,"","ugali"],["Chapo",100,P,"","chapati","chapati"],["Chips",200,P,"","chips"]]],
 ["Snacks",[["Mandazi",100,P,"","mandazi"],["Samosas",200,P,"pair","samosa"],["Sausages",200,P,"pair","sausage"],["Eggs",100,0,"pair","egg"]]],
 ["Vinywaji · Drinks",[["Soda",100,P,"300 ml","b-fanta"],["Soda",150,P,"500 ml","b-fanta"],["Chai",100,0,"mug","tea","tea"],["Chai",150,0,"pot","tea-pot","tea"],["Black coffee",100,0,"","coffee"],["Mursik",150,P,"","mursik"],["Fresh milk",100,0,"","milk"],["Del Monte",400,P,"1 litre","delmonte","juice"],["Dawa",100,0,"","dawa"],["Water",100,P,"500 ml","water"],["Water",150,P,"1 litre","water"]]]
];
/* The Bar: [section, look, [[name, [[size, price KES], ...], extra search words]]]. Add or change drinks here. */
const B=[
 ["Beer","beer",[["Tusker Lager",[["500 ml",300],["can",350]]],["Tusker Malt",[["can",350]]],["Tusker Lite",[["can",350]]],["White Cap",[["",300],["can",350]]],["Balozi",[["",300],["can",300]]],["Guinness",[["500 ml",300],["can",350]],"stout"],["Pilsner",[["",300]]],["Heineken",[["",400]]],["Faxe",[["",350]]]]],
 ["Cider & coolers","cider",[["Tusker Cider",[["can",350]]],["Savanna",[["",350]]],["Manyatta",[["",350]]],["Snapp",[["",300]],"snap"],["Smirnoff Black Ice",[["330 ml can",300]]],["Guarana",[["",300]]],["P. Punch",[["",300]]],["Raspberry",[["",300]]]]],
 ["Wine","wine",[["Casa Buena",[["750 ml",1500]]],["Caprice",[["750 ml",1500],["1 L",1800]]],["Blackbird",[["750 ml",2000]]]]],
 ["Whisky","whisky",[["Johnnie Walker Red Label",[["250 ml",1200],["375 ml",1500],["750 ml",3000],["1 L",5500]],"jw"],["Johnnie Walker Black Label",[["250 ml",1500],["375 ml",2250],["750 ml",5000],["1 L",6000]],"jw"],["Black & White",[["250 ml",650],["350 ml",1000],["750 ml",2000],["1 L",3000]]],["VAT 69",[["375 ml",1300],["750 ml",2500]],"vat69"],["Bond 7",[["250 ml",600],["350 ml",1000],["750 ml",1700]],"bond7"],["Grant's",[["750 ml",2800]],"grants"],["Jameson",[["750 ml",4500],["1 L",5500]]],["Jack Daniel's",[["350 ml",3500]],"daniels"],["Singleton 12 years",[["",8000]]]]],
 ["Gin, vodka & cane","clear",[["Gilbey's Gin",[["250 ml",600],["350 ml",1000],["750 ml",1800]],"gilbeys"],["Gordon's Dry Gin",[["350 ml",1350],["750 ml",2800]],"gordons"],["Gordon's Sicilian Lemon",[["750 ml",2800]],"gordons"],["Smirnoff Vodka",[["250 ml",650],["375 ml",1000],["750 ml",2000]]],["Chrome Vodka",[["750 ml",850]]],["Triple Ace",[["250 ml",350],["750 ml",800]]],["KC Smooth",[["250 ml",400],["350 ml",600],["750 ml",1000]],"kenya cane"],["KC Ginger",[["250 ml",400],["750 ml",1000]],"kenya cane"],["KC Pineapple",[["250 ml",400],["750 ml",1000]],"kenya cane"]]],
 ["Brandy, rum & cream","brandy",[["Viceroy",[["250 ml",650],["350 ml",1000],["750 ml",2000]]],["Richot",[["250 ml",600],["350 ml",1000],["750 ml",2000]]],["County",[["750 ml",1000]]],["Captain Morgan Gold",[["250 ml",550],["750 ml",1700]]],["Captain Morgan Muck Pit",[["250 ml",600],["750 ml",1500]],"muckpit"],["Amarula",[["375 ml",1500]],"liqueur"]]]
];

/* Dishes in these sections ask the guest to pick one of the options. */
const CHOICES={"Choma or wet fry":["Sukuma wiki","Cabbage"]};

/* One entry for everything that can be ordered. The key is made from the name and size. */
const key=(n,s)=>`${n} ${s}`.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const ITEMS=[
 ...M.flatMap(([c,a])=>a.map(([name,price,,size,img])=>({key:key(name,size),name,size,price,section:c,img,bar:false,choices:CHOICES[c]||[]}))),
 ...B.flatMap(([c,,a])=>a.flatMap(([name,z])=>z.map(([size,price])=>({key:key(name,size),name,size,price,section:c,bar:true,choices:[]}))))
];
return {M,B,ITEMS,key};
})();
if(typeof module!=="undefined")module.exports=MENU;
