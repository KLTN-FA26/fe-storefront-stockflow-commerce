"use client";

import { useLayoutEffect } from "react";

import { useSignedIn } from "@/lib/auth/use-signed-in";
import { useIsMock } from "@/providers/app-providers";

/**
 * `data-session` on <html>, said before the first paint: the server cannot know who is reading (the token lives in
 * localStorage), and the header is one row high for a visitor and two for a customer. The script reads what
 * `useSignedIn` reads, with the same rule for an expired token; from then on the hook keeps the mark true.
 */
export const sessionScript = (isMock: boolean) => `
(function(){
  var who='visitor';
  try{
    var state=(JSON.parse(localStorage.getItem('stockflow-auth')||'{}')||{}).state||{};
    var token=state.isAuthenticated&&state.tokens&&state.tokens.accessToken;
    if(token){
      who='customer';
      try{
        var body=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
        if(JSON.parse(atob(body+'==='.slice((body.length+3)%4))).exp*1000-10000<=Date.now())who='visitor';
      }catch(e){}
    }
  }catch(e){}
  document.documentElement.dataset.session=${isMock ? "'customer'" : "who"};
})();
`;

export function SessionMark() {
  const isMock = useIsMock();
  const signedIn = useSignedIn();
  useLayoutEffect(() => {
    if (signedIn === undefined) return;
    document.documentElement.dataset.session = signedIn ? "customer" : "visitor";
  }, [signedIn]);
  return <script dangerouslySetInnerHTML={{ __html: sessionScript(isMock) }} />;
}
