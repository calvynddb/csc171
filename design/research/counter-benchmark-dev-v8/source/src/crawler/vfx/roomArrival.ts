/** The first threshold is a one-way music decision for the entire attempt. */
export function hasEnteredDungeon(y:number,seam:number,entranceOpen:boolean,latched:boolean):boolean {
  return latched||!entranceOpen||y<=seam;
}
