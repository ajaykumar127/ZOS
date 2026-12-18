import { DatabaseSync, backup } from 'node:sqlite';
import { copyFile, mkdir, chmod, unlink } from 'node:fs/promises';
import { constants } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
export async function backupAudit(source,destination){
 const input=resolve(source),output=resolve(destination);
 if(input===output)throw new Error('Backup destination must differ from the active database.');
 await mkdir(dirname(output),{recursive:true,mode:0o700});
 const temporary=output+'.partial-'+randomUUID();let database;
 try{database=new DatabaseSync(input,{readOnly:true});await backup(database,temporary);await chmod(temporary,0o600);await copyFile(temporary,output,constants.COPYFILE_EXCL);await chmod(output,0o600);return output}
 finally{database?.close();await unlink(temporary).catch(()=>{})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const source=process.env.ZOS_AUDIT_DB||resolve(root,'data/audit.sqlite');
 const destination=process.argv[2]||resolve(root,'data/backups/audit-'+new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite');
 console.log('Audit backup saved: '+await backupAudit(source,destination));
}
