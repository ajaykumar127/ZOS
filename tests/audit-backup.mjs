import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {backupAudit} from '../scripts/audit-backup.mjs';
const dir=await mkdtemp(join(tmpdir(),'zos-audit-backup-'));let database;
try{const source=join(dir,'live.sqlite'),destination=join(dir,'backups/snapshot.sqlite');database=new DatabaseSync(source);database.exec('CREATE TABLE audit(id INTEGER PRIMARY KEY, event TEXT); INSERT INTO audit VALUES(1,\'first receipt\');');await backupAudit(source,destination);database.exec("INSERT INTO audit VALUES(2,'later receipt')");const snapshot=new DatabaseSync(destination,{readOnly:true});assert.equal(snapshot.prepare('SELECT COUNT(*) AS count FROM audit').get().count,1);snapshot.close();await assert.rejects(backupAudit(source,destination),/exist/i);await assert.rejects(backupAudit(source,source),/differ/);if(process.platform!=='win32')assert.equal((await stat(destination)).mode&0o777,0o600);console.log('PASS Consistent audit backup preserves the live database, refuses overwrite and restricts file access');}
finally{database?.close();await rm(dir,{recursive:true,force:true})}
