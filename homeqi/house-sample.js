// A made-up house to start from. Nobody's real floor plan goes in the repo.
const SAMPLE_HOUSE = { rooms:[
  { name:'Entry', x:12, y:14, w:9, d:16, floor:'tile', wall:'#d9cbb0', items:[{t:'door',x:4.5,y:16},{t:'stairs',x:5.5,y:7.5,r:2},{t:'plant',x:8,y:15}] },
  { name:'Living room', x:21, y:14, w:14, d:14, floor:'wood', wall:'#c9b990', items:[{t:'arch',x:0,y:11},{t:'window',x:7,y:14},{t:'fire',x:13.3,y:6,r:1},{t:'couch',x:4,y:7,r:3,c:'#7d8796'},{t:'coffee',x:7.5,y:7,r:1},{t:'rug',x:7,y:7,r:1},{t:'chair',x:9,y:2,r:0},{t:'plant',x:13,y:1}] },
  { name:'Kitchen', x:12, y:0, w:14, d:14, floor:'tile', wall:'#d9cbb0', items:[{t:'arch',x:5.5,y:14},{t:'counter',x:4,y:1,r:0},{t:'stove',x:8.5,y:1,r:0},{t:'sink',x:12.5,y:1,r:0},{t:'fridge',x:1.3,y:5,r:3},{t:'island',x:7,y:6,r:0},{t:'window',x:12,y:0}] },
  { name:'Dining room', x:26, y:0, w:12, d:14, floor:'wood', wall:'#c9b990', items:[{t:'arch',x:0,y:8},{t:'arch',x:4,y:14},{t:'dining',x:6,y:7,r:1},{t:'rug',x:6,y:7,r:1},{t:'glass',x:6,y:0},{t:'dresser',x:11.2,y:7,r:1}] },
  { name:'Bedroom', x:0, y:14, w:12, d:13, f:1, wall:'#8b93a3', items:[{t:'door',x:12,y:11},{t:'bed',x:3.5,y:3.6,r:0},{t:'stand',x:6.8,y:.8},{t:'window',x:0,y:8},{t:'desk',x:2,y:11,r:3}] },
  { name:'Landing', x:12, y:14, w:9, d:16, f:1, floor:'cream', wall:'#d9cbb0', items:[{t:'arch',x:4.5,y:0},{t:'picture',x:9,y:5},{t:'picture',x:9,y:9}] },
  { name:'Loft', x:12, y:0, w:14, d:14, f:1, floor:'cream', wall:'#d9cbb0', items:[{t:'coffee',x:6,y:7,r:0},{t:'rug',x:6,y:7,r:0},{t:'shelf',x:2,y:.7},{t:'couch',x:6,y:11,r:2,c:'#b5654a'},{t:'window',x:8,y:0}] },
] };
