import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'

// A quota is shared across clients and process restarts. Count an attempt
// before opening a connection. Missing usage (including timeouts) retains the
// conservative reservation. Only aggregates and opaque attempt IDs are stored.
export function reviewBudget(file,{calls=60,tokens=120000}={}){
  if(![calls,tokens].every(n=>Number.isSafeInteger(n)&&n>0))throw Error('Invalid review quota')
  const db=new DatabaseSync(file,{timeout:100})
  db.exec(`
    CREATE TABLE IF NOT EXISTS review_usage(
      id TEXT PRIMARY KEY, day TEXT NOT NULL, tokens INTEGER NOT NULL, settled INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS review_day ON review_usage(day);
    DELETE FROM review_usage WHERE day < date('now','-31 days');
  `)
  const take=db.prepare(`
    INSERT INTO review_usage(id,day,tokens)
    SELECT ?,date('now'),? FROM (
      SELECT COUNT(*) AS n,COALESCE(SUM(tokens),0) AS used FROM review_usage WHERE day=date('now')
    ) WHERE n<? AND used+?<=?`)
  const settle=db.prepare('UPDATE review_usage SET tokens=?,settled=1 WHERE id=? AND settled=0')
  const usage=db.prepare(`SELECT COUNT(*) AS calls,COALESCE(SUM(tokens),0) AS tokens,
    COALESCE(SUM(settled),0) AS measured FROM review_usage WHERE day=date('now')`)
  return {
    reserve(cost){
      if(!Number.isSafeInteger(cost)||cost<1)return null
      const id=randomUUID()
      if(!take.run(id,cost,calls,cost,tokens).changes)return null
      return actual=>{
        if(Number.isSafeInteger(actual)&&actual>0)settle.run(actual,id)
      }
    },
    usage:()=>({...usage.get()}),
    close:()=>db.close(),
  }
}
