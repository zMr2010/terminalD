export async function request(path, body, signal) {
  const result=await fetch('/api/'+path,{
    method:body ? 'POST':'GET', signal:signal??AbortSignal.timeout(33000),
    credentials:'same-origin',cache:'no-store',
    ...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),
  })
  if(!result.headers.get('content-type')?.includes('application/json'))throw new Error('network')
  const response=await result.json()
  if (!result.ok)throw Object.assign(new Error(response.error),response)
  return response
}
