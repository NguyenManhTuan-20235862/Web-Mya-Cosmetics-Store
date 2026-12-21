export class ReturnActionError extends Error {
  constructor(message:string,readonly uncertain:boolean) {
    super(message);
  }
}
