// Rules carried over from _TrainCar.cs and PlayerController.cs.
export const HEAL_INTERVALS=[2,1.5,1.1,.9,.7];
export const REQUIRED_SUPPLIES=.501;
export function freshTrain(){return [
 {name:'Engine',hp:150,max:150,armor:1,cargo:0,capacity:0,engineers:1,repairIn:2},
 {name:'Freight',hp:150,max:150,armor:1,cargo:200,capacity:200,engineers:0,repairIn:2},
 {name:'Caboose',hp:150,max:150,armor:1,cargo:0,capacity:0,engineers:0,repairIn:2}
]}
export function damageCar(car,damage,cargo=0){if(car.hp<=0)return;car.hp=Math.max(0,car.hp-Math.max(1,Math.floor(damage*(1-car.armor*.1))));car.cargo=car.hp>0?Math.max(0,car.cargo-cargo):0;}
export function repairTick(car,dt){if(car.hp<=0||!car.engineers)return;const interval=HEAL_INTERVALS[Math.min(4,car.engineers-1)];if(car.hp>=car.max){car.repairIn=interval;return}car.repairIn-=dt;if(car.repairIn<=0){const ratio=car.hp/car.max;car.hp=Math.min(car.max,car.hp+(ratio<.1?6:ratio<.3?4:ratio<.6?3:ratio<.8?2:1));car.repairIn=interval;}}
export function delivered(train){const capacity=train.reduce((s,c)=>s+c.capacity,0);return capacity>0&&train.reduce((s,c)=>s+c.cargo,0)/capacity>=REQUIRED_SUPPLIES;}
export function transferEngineer(train,index){if(!train[index]||train[index].hp<=0)return false;const source=train.find(c=>c.engineers>0);if(!source||source===train[index])return false;source.engineers--;train[index].engineers++;train[index].repairIn=2;return true;}
