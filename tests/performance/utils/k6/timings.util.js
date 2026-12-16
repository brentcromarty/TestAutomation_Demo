import { sleep } from 'k6';

export function thinkTime(min, max) {
  if(!max) {
    const sec = min/1000;
    console.log(`Sleeping for min: ${min} msec`)
    sleep(sec);
  }
  else {
    const sleepTime = Math.floor(Math.random() * max + min);
    const sec = sleepTime/1000;
    console.log(`Sleeping randomly chosen: ${sleepTime} msec`);
    sleep(sec);
  }
}

export function startPacing() {
    return Date.now();
}

export function endPacing(pacingStart, pacingInterval) {
    const endTime = Date.now();
    const elapsed =  endTime - pacingStart;
    
    if(elapsed < pacingInterval) {
        const iterationDelay = pacingInterval - elapsed;
        const sec = iterationDelay/1000;
        console.log(`Pacing, delaying start of next iteration by: ${iterationDelay} msec`);
        sleep(sec);
    }
}