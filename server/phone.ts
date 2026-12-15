import {z} from "zod";
export const phone=z.string().trim().max(25).transform(v=>v.replace(/[ ()-]/g,""))
  .pipe(z.string().regex(/^\+?(?!0+$)[0-9]{8,15}$/));
