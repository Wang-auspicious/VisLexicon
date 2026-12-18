import {createReviewer} from './candidate-review.mjs'
import {reviewBudget} from './review-budget.mjs'
import {createReviewSearch,reviewConversation} from './search-review.mjs'

export function reviewRuntime({catalogue,semantic,apiKey,file,quota,timeoutMs,cacheMs,onPool,fetchImpl}){
  if(!catalogue?.reviewPool||!apiKey||!file)return null
  const budget=reviewBudget(file,quota)
  const select=createReviewer({apiKey,budget,cacheMs,fetchImpl})
  if(!select){budget.close();return null}
  const search=createReviewSearch({catalogue,semantic,select,timeoutMs,onPool})
  return {
    search,conversation:reviewConversation(search),
    ready:Promise.all([catalogue.warm(),semantic?.startup]).then(([,ready])=>Boolean(ready)),
    usage:()=>budget.usage(),
    close(){semantic?.close();select.close();budget.close()},
  }
}
