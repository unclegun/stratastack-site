import test from 'node:test';
import assert from 'node:assert/strict';
import {freshTrain,damageCar,repairTick,delivered,transferEngineer} from '../src/rules.js';
test('delivery requires more than half the original cargo',()=>{const cars=freshTrain();cars[1].cargo=100;assert.equal(delivered(cars),false);cars[1].cargo=101;assert.equal(delivered(cars),true)});
test('armor rounds damage down with a one-point floor',()=>{const car=freshTrain()[0];damageCar(car,7);assert.equal(car.hp,144);damageCar(car,.1);assert.equal(car.hp,143)});
test('destroyed freight loses cargo and cannot be healed',()=>{const car=freshTrain()[1];car.engineers=1;damageCar(car,1000);repairTick(car,10);assert.equal(car.hp,0);assert.equal(car.cargo,0)});
test('engineer repairs more near death and transfers without duplication',()=>{const cars=freshTrain();assert.equal(transferEngineer(cars,1),true);cars[1].hp=10;repairTick(cars[1],2);assert.equal(cars[1].hp,16);assert.equal(cars.reduce((sum,c)=>sum+c.engineers,0),1);assert.equal(transferEngineer(cars,1),false);cars[2].hp=0;assert.equal(transferEngineer(cars,2),false)});
test('looters remove cargo independently from armor',()=>{const car=freshTrain()[1];damageCar(car,7,10);assert.equal(car.hp,144);assert.equal(car.cargo,190)});
