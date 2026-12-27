import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
const username=process.argv[2];
const db=new PrismaClient();
async function main() {
  if(!username) throw new Error('Usage: npm run grant-admin -w backend -- <username>');
  const user=await db.user.findUnique({where:{username},select:{id:true,isActive:true}});
  if(!user?.isActive) throw new Error('An active account with that username was not found.');
  await db.user.update({where:{id:user.id},data:{role:'admin'}});
  console.log('Administrator role granted to '+username+'. Sign out and sign back in.');
}
main().catch(()=>{console.error('Could not grant administrator access. Check the username and database configuration.');process.exitCode=1;}).finally(()=>db.$disconnect());

