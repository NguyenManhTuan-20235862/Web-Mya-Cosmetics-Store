import {skipToken,useIsMutating,useMutation,useQuery,useQueryClient} from '@tanstack/react-query';

export class ReturnActionError extends Error {
  constructor(message:string,readonly uncertain:boolean) {
    super(message);
  }
}

// The session cache survives tab changes and is cleared when access changes.
// Retry the submitted snapshot even if a refetch already reflects the write.
export function useReturnAction<Input extends {requestId:string},Result>(
  key:string[],send:(body:Input)=>Promise<Result>,refresh:(body:Input)=>Promise<void>,
) {
  const client=useQueryClient();
  const pending=useQuery<Input|null>({queryKey:key,queryFn:skipToken,enabled:false,initialData:null,gcTime:Infinity});
  const busy=useIsMutating({mutationKey:key})>0;
  const action=useMutation({
    mutationKey:key,retry:false,mutationFn:send,
    onError(error){
      if(error instanceof ReturnActionError&&!error.uncertain)client.setQueryData(key,null);
    },
    async onSuccess(_,body){
      client.setQueryData(key,null);
      await refresh(body);
    },
  });
  function submit(input:Input){
    if(client.isMutating({mutationKey:key}))return;
    const body=client.getQueryData<Input|null>(key)??input;
    client.setQueryData(key,body);
    action.mutate(body);
  }
  return {...action,submit,attempt:pending.data,isPending:busy||action.isPending};
}
