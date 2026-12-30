// The formulas of said.test.js. Each letter is a column of "sales": see SALES there.
// T1 to T20 have one value for all rows.
const linesOf = (text) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

export const TO_DATABASES = {
  'Numbers of one row': linesOf(`
    =B2
    =C2
    =5
    =-5
    =+B2
    =(B2)
    =B2+C2
    =B2-(C2-D2)
    =(B2+C2)*D2
    =B2*(C2*D2)
    =B2/C2
    =B2/(C2+D2)
    =(B2+C2)/2
    =B2/I2/4
    =B2/(I2/4)
    =B2/0
    =B2^2
    =(B2+1)^(I2-1)
    =2^3^2
    =-B2^2
    =-(B2+C2)
    =1--B2
    =B2-(-I2)
    =-(-B2)
    =-(-3)*B2
    =B2*21%
    =B2%
    =(B2+C2)%
    =-B2%
    =B2+G2
    =G2*2
    =(B2>1)+(C2>1)
    =--(B2>1)
    =TRUE+1
    =B2+1.5E3
    =1E-7*B2
    =1E22*B2
    =ROUND(C2,2)
    =ROUND(C2,)
    =ROUND(B2+C2,B2)
    =ROUND(C2,-2)
    =ROUND(C2,B2-1)
    =ROUND(-C2,1)
    =ROUND(C2/B2,1)
    =ROUND(C2*2,0)*3
    =INT(C2)
    =INT(B2)
    =INT(B2/I2)
    =INT(-C2)
    =ABS(B2)
    =ABS(C2-D2)
    =ABS(C2/D2)
    =SQRT(B2)
    =SQRT(C2+1)
    =POWER(B2,2)
    =POWER(B2+1,C2)
    =MOD(B2,3)
    =MOD(C2,D2)
    =MOD(B2+1,I2-1)
    =MOD(-B2,3)*2
    =10-MOD(B2,3)
    =MOD(B2,0)
    =B2*$T$1
    =B2+$T$2
    =B2*$T$7
    =B2-$T$7
    =-$T$7
    =B2^C2
    =0^0
    =B2*I2+B2*I2
    =IF($T$5,B2,0)
    =B2*$T$15
    =MOD(B2,I2)
    =MOD(B2,C2)
    =MOD(C2,B2)
    =B2-$T$20
    =B2-$T$17
    =B2^$T$1
  `),
  'Conditions of one row': linesOf(`
    =B2>1
    =B2=C2
    =B2<>C2
    =B2<=C2+1
    =A2="North"
    =A2<>"North"
    =A2<"M"
    ="North"=A2
    =A2=H2
    =A2=$T$3
    =A2=$T$8
    =A2=""
    =A2<>""
    =""=A2
    =B2=""
    =B2<>""
    =E2=""
    =E2<>""
    =G2=""
    =A2&H2=""
    =LEFT(A2,1)<>""
    =G2
    =G2=TRUE
    =G2=FALSE
    =G2<>TRUE
    =TRUE=G2
    =G2=M2
    =(B2>1)=(C2>1)
    =(B2>1)=TRUE
    =(B2>1)<>TRUE
    =TRUE
    =FALSE
    =E2>F2
    =E2=F2
    =E2>=DATE(2027,3,4)
    =E2>=$T$4
    =E2>TODAY()
    =J2>E2
    =J2>K2
    =ISBLANK(A2)
    =ISBLANK(B2)
    =NOT(ISBLANK(E2))
    =ISBLANK(G2)
    =AND(B2>1,C2>1)
    =AND(B2>1)
    =AND(G2,M2)
    =AND(G2,B2>1)
    =AND(B2,C2)
    =AND(TRUE,B2>1)
    =OR(B2>1,C2>1)
    =OR(G2,M2)
    =OR(G2,B2)
    =OR(FALSE,B2>1)
    =OR(AND(B2>1,C2>1),D2>1)
    =AND(OR(B2>1,C2>1),D2>1)
    =AND(NOT(G2),B2>1)
    =NOT(G2)
    =NOT(B2>1)
    =NOT(B2)
    =NOT(AND(B2>1,C2>1))
    =NOT(NOT(G2))
    =NOT(TRUE)
    =A2=$T$18
    =A2=$T$19
    =G2=$T$5
    =G2=$T$11
  `),
  'IF and its like': linesOf(`
    =IF(B2>1,"big","small")
    =IF(B2>1,C2,B2)
    =IF(B2>1,B2,I2)
    =IF(B2>1,A2,H2)
    =IF(B2>1,E2,F2)
    =IF(B2>1,E2,J2)
    =IF(B2>1,G2,M2)
    =IF(B2>1,TRUE,FALSE)
    =IF(B2>1,C2>1,FALSE)
    =IF(G2,1,0)
    =IF(B2,1,0)
    =IF(TRUE,B2,0)
    =IF(NOT(G2),1,0)
    =IF(ISBLANK(A2),"none",A2)
    =IF(A2="","none",A2)
    =IF(B2="",0,B2+1)
    =IF(B2>1,,5)
    =IF(B2>1,5,)
    =IF(B2>1,"")
    =IF(B2>1,IF(C2>1,"a","b"),"c")
    =IF(B2>1,1,0)+1
    =IF(B2/C2>1,"big","small")
    =IF(AND(B2>1,A2="North"),C2*0.9,C2)
    =IFS(B2>9,"big",B2>1,"middle",TRUE,"small")
    =IFS(B2>9,"big",B2>1,"middle")
    =IFS(TRUE,"always")
    =IFS(B2>9,"big",TRUE,"small")
    =IFS(G2,1,M2,2)
    =IF(IFS(B2>9,1,B2>1,2)>1,"a","b")
    =SWITCH(B2,1,"one",2,"two","other")
    =SWITCH(B2,1,"one",2,"two")
    =SWITCH(B2,0,"none","some")
    =SWITCH(A2,"North","N","South","S","?")
    =SWITCH(A2,"North",B2,C2)
    =SWITCH(A2,"","none","x")
    =SWITCH(TRUE,B2>9,"big",B2>1,"middle","small")
    =SWITCH(TRUE,G2,"paid","open")
    =SWITCH(G2,TRUE,"paid","open")
    =SWITCH(WEEKDAY(E2),1,"Sunday","other")
    =IFERROR(B2/C2,0)
    =IFERROR(B2/C2,"none")
    =IFERROR((B2+1)/(C2-1),0)
    =IFERROR(B2/C2,B2)
    =IFERROR(B2/C2,-1)+1
    =IFERROR(-B2/-C2,0)
    =IFERROR(1/I2,0)
    =IF(IFERROR(B2/C2,0)>1,1,0)
    =IFERROR(SQRT(B2)/C2,0)
    =IFERROR(ABS(SQRT(B2))/C2,0)
    =IFERROR(-SQRT(B2)/C2,0)
    =IFERROR(SQRT(B2)%/C2,0)
    =IFERROR((SQRT(B2)+1)/C2,0)
    =IFERROR((1+SQRT(B2))/C2,0)
    =IFERROR(ROUND(SQRT(B2),1)/C2,0)
    =IFERROR(INT(SQRT(B2))/C2,0)
    =IFERROR(LEN(A2&INT(SQRT(B2)))/C2,0)
    =IFERROR(LEN(LEFT(A2&INT(SQRT(B2)),2))/C2,0)
    =IFERROR(LEN(MID(A2&INT(SQRT(B2)),1,2))/C2,0)
    =IFERROR(LEN(TRIM(A2&INT(SQRT(B2))))/C2,0)
    =IFERROR(LEN(SUBSTITUTE(A2&INT(SQRT(B2)),"a","b"))/C2,0)
    =IFERROR(IF(B2>1,SQRT(B2),1)/C2,0)
    =IFERROR(IF(SQRT(B2)>1,1,2)/C2,0)
    =IFERROR(IF(1>SQRT(B2),1,2)/C2,0)
    =IFERROR(IF(NOT(SQRT(B2)>1),1,2)/C2,0)
    =IFERROR(MOD(B2,5)/C2,0)
    =IFERROR(POWER(B2,2)/C2,0)
    =IFERROR(B2/SQRT(C2),0)
    =IFERROR(LET(x,SQRT(B2),x+1)/C2,0)
    =IFERROR(YEAR(E2+B2)/C2,0)
    =IFERROR(YEAR(E2)/B2,0)
    =IFERROR(WEEKDAY(E2)/B2,0)
    =IFERROR((F2-E2)/B2,0)
    =IFERROR(LEN(A2)/B2,0)
    =IFERROR(ROUND(B2,1)/C2,0)
    =IFERROR(B2/5,0)
    =A2&IFERROR(B2/C2,0)
    =SWITCH(A2,"a",1,"",2,3)
    =SWITCH(G2,FALSE,"open","paid")
  `),
  Texts: linesOf(`
    =A2
    ="it's 5% of ""all"" C:\\new"
    ="Zürich"
    ="日本"
    =A2&" "&H2
    =A2&B2
    =B2&""
    =A2&5
    =A2&-5
    =A2&(B2+1)
    =(B2+1)&(I2*2)
    =A2&IF(B2>1,"!","")
    =A2&IF(B2>1,B2,I2)
    =A2&LEN(H2)
    =A2&INT(C2)
    =CONCATENATE(A2,"-",B2)
    =CONCATENATE(A2)
    =A2&(H2&"x")
    =A2&$T$8
    =A2&$T$2
    =A2&$T$9
    =LEFT(A2,3)
    =LEFT(A2)
    =LEFT(A2,)
    =LEFT(A2,0)
    =RIGHT(A2,3)
    =RIGHT(A2)
    =MID(A2,2,3)
    =MID(A2,1,0)
    =LEN(A2)
    =LEN(A2&" ")
    =LEN(A2)*2
    =LEN("abc")
    =UPPER(A2)
    =LOWER(A2&"X")
    =TRIM(A2)
    =TRIM(A2&"  x")
    =SUBSTITUTE(A2,"-","")
    =SUBSTITUTE(A2,H2,"x")
    =SUBSTITUTE(A2,"","x")
    =SUBSTITUTE(A2&"-","-","")
    =SUBSTITUTE(SUBSTITUTE(A2,"-",""),"b","c")
    =UPPER(SUBSTITUTE(A2,"-",""))
    =SUBSTITUTE(A2,"-","")="ab"
    =IF(LEFT(SUBSTITUTE(A2,"-",""),2)="ab",1,0)
    =IF(TRIM(SUBSTITUTE(A2,"-",""))=H2,1,0)
    =IF(MID(SUBSTITUTE(A2,"-",""),1,2)<>"ab",1,0)
    =UPPER(LEFT(A2,1))&LOWER(MID(A2,2,50))
    =IF(LEN(A2)>5,LEFT(A2,5)&"...",A2)
    =A2&(B2+I2)
    =A2&(B2+C2)
    =A2&(B2/2)
    =A2&-B2
    =A2&ABS(B2)
    =A2&ABS(C2)
    =A2&LEN(H2)
    =A2&MOD(B2,I2)
    =A2&YEAR(E2)
    =A2&WEEKDAY(E2,2)
    =A2&(F2-E2)
    =A2&IF(B2>1,1,2)
    =A2&IF(B2>1,1,C2)
    =A2&IF(B2>1,B2,"x")
    =A2&COUNTA(A:A)
    =A2&TRUE
    =A2&$T$7
    =A2&$T$1
    =A2&B2%
    =A2&ROUND(C2,0)
  `),
  Dates: linesOf(`
    =E2
    =J2
    =E2+30
    =30+E2
    =E2-30
    =E2+B2
    =E2-B2
    =E2+(B2+1)
    =E2-(B2+1)
    =E2+B2*7
    =E2--B2
    =E2-(-2*B2)
    =E2+30+B2
    =J2+1
    =J2-1
    =J2-B2
    =J2+B2*2
    =F2-E2
    =F2-E2+1
    =(F2-E2)*2
    =F2-(E2+1)
    =F2-DATE(2027,1,1)
    =TODAY()-E2
    =IF(TODAY()>E2,"late","on time")
    =DAYS(F2,E2)
    =DAYS(F2,E2)/7
    =TODAY()
    =TODAY()+7
    =DATE(2027,3,4)
    =DATE(1900,1,31)
    =DATE(1900,3,1)
    =DATE(2028,2,29)
    =YEAR(E2)
    =YEAR(J2)
    =MONTH(E2+30)
    =DAY(E2)
    =YEAR(E2)*100+MONTH(E2)
    =YEAR(E2)&"-"&MONTH(E2)
    =YEAR(TODAY())-YEAR(E2)
    =WEEKDAY(E2)
    =WEEKDAY(E2,1)
    =WEEKDAY(E2,2)
    =WEEKDAY(E2,2)*2
    =WEEKDAY(E2)=1
    =EDATE(E2,1)
    =EDATE(E2,-12)
    =EDATE(E2,B2)
    =EDATE(E2,B2+1)
    =EDATE(E2+1,2)
    =EDATE(E2,1)-1
    =EDATE(E2,12)-E2
    =EDATE(E2,-B2)
    =EDATE($T$4,B2)
    =EOMONTH(E2,0)
    =EOMONTH(E2,-1)+1
    =EOMONTH(E2,B2)
    =EOMONTH(E2,B2-1)
    =DAY(EOMONTH(E2,0))
    =EOMONTH(E2,-B2)
    =E2+$T$2
    =E2>=$T$4+7
  `),
  Totals: linesOf(`
    =SUM(B:B)
    =SUM(C2:C500)
    =SUM(C$2:C$500)
    =SUM(C1:C500)
    =SUM(-C2:C500)
    =SUM(C2:C500)*1.21
    =SUM(C:C)+SUM(D:D)
    =SUM(C:C)-SUM(B:B)-1
    =SUM(B:B)/COUNT(B:B)
    =SUM(C:C)/ROWS(C2:C500)
    =ROUND(SUM(C:C),2)
    =AVERAGE(B:B)
    =AVERAGE(C2:C500)
    =AVERAGE(C:C)*2
    =IF(AVERAGE(C:C)>5,"high","low")
    =MIN(B:B)
    =MAX(C:C)
    =MIN(E:E)
    =MAX(E:E)
    =MAX(J:J)
    =MAX(E:E)-MIN(E:E)
    =TODAY()-MAX(E:E)
    =COUNT(B:B)
    =COUNT(C2:C500)
    =COUNT(E:E)
    =COUNTA(A:A)
    =COUNTA(A:A)-1
    =COUNTA(A2:A500)
    =COUNTA(B2:B500)
    =ROWS(A2:A500)
    =ROWS(A1:A500)
    =ROWS(UNIQUE(A2:A500))
    =ROWS(UNIQUE(B2:B500))
    =ROWS(UNIQUE(A:A))
    =ROWS(UNIQUE(A2:A500))-1
    =2*ROWS(UNIQUE(A2:A500))
    =SUMPRODUCT(B2:B500,C2:C500)
    =SUMPRODUCT(B2:B500,I2:I500)
    =SUM(Sales[Price])
    =SUM(B2)
    ="Total: "&SUM(B:B)
    =IF(SUM(C:C)>100,"much","little")
    =SUM(C:C)*$T$1
    =IFERROR(SUM(C:C)/SUM(D:D),0)
    =LET(t,SUM(C:C),n,COUNT(C:C),t/n)
    =COUNTUNIQUE(B2:B500)
    =COUNTUNIQUE(E2:E500)
    =COUNTUNIQUE($A$1:$A$500)
    =SUM(B2:D2)
    =SUM(B2,C2:C9)
    =SUM(B:G)
    =SUM(B:H)
    =SUM(Z:AB)
    =SUM(AZ2:BA9)
    =SUM(D:B)
    =SUM(Sales[[Amount]:[Price]])
    =SUM(Sales[[#Headers],[Amount]])
  `),
  'Totals with conditions': linesOf(`
    =SUMIF(A:A,"North",C:C)
    =SUMIF(C:C,">100")
    =SUMIF(C2:C500,">100",)
    =SUMIFS(C:C,A:A,"North")
    =SUMIFS(B2:B500,A2:A500,"North",C2:C500,">5")
    =COUNTIF(A:A,"North")
    =COUNTIF(A2:A500,"<>")
    =COUNTIF(A:A,"<>")
    =COUNTIF(A:A,"<>North")
    =COUNTIF(A2:A500,"")
    =COUNTIF(A2:A500,"=")
    =COUNTIF(B2:B500,"")
    =COUNTIF(B2:B500,"=")
    =COUNTIF(A2:A500,"=North")
    =COUNTIF(A2:A500,">M")
    =COUNTIF(A2:A500,"<M")
    =COUNTIF(A2:A500,"<=M")
    =COUNTIF(A2:A500,"O'Brien")
    =COUNTIF(A2:A500,"N*")
    =COUNTIF(A2:A500,"N**")
    =COUNTIF(A2:A500,"*th")
    =COUNTIF(A2:A500,"*or*")
    =COUNTIF(A2:A500,"*")
    =COUNTIF(A2:A500,"<>*")
    =COUNTIF(A2:A500,"<>N*")
    =COUNTIF(A2:A500,"<>*th")
    =COUNTIF(A2:A500,"<>*or*")
    =COUNTIF(A2:A500,"N?rth")
    =COUNTIF(A2:A500,"<>N?rth")
    =COUNTIF(A2:A500,"~*x")
    =COUNTIF(A2:A500,"what~?")
    =COUNTIF(A2:A500,"~~x*")
    =COUNTIF(A2:A500,"a~b")
    =COUNTIF(A2:A500,"*5%_[x]!*")
    =COUNTIF(A2:A500,"*a~*b*")
    =COUNTIF(A2:A500,">N*")
    =COUNTIF(A2:A500," North ")
    =COUNTIF(B2:B500,5)
    =COUNTIF(B2:B500,"5")
    =COUNTIF(B2:B500,"=5")
    =COUNTIF(B2:B500,0)
    =COUNTIF(B2:B500,-1)
    =COUNTIF(B2:B500,"<>5")
    =COUNTIF(B2:B500,"<>0")
    =COUNTIF(B2:B500,"<5")
    =COUNTIF(B2:B500,"<0")
    =COUNTIF(B2:B500,"<=0")
    =COUNTIF(B2:B500,"<=-1")
    =COUNTIF(B2:B500,">0")
    =COUNTIF(B2:B500,">-1")
    =COUNTIF(B2:B500,">=0")
    =COUNTIF(B2:B500,">=1")
    =COUNTIF(C2:C500,">10%")
    =COUNTIF(C2:C500,">.5")
    =COUNTIF(C2:C500,"> 5")
    =COUNTIF(C2:C500,">1e3")
    =COUNTIF(G2:G500,TRUE)
    =COUNTIF(G2:G500,FALSE)
    =COUNTIF(G2:G500,"TRUE")
    =COUNTIF(G2:G500,"<>TRUE")
    =COUNTIF(G2:G500,"<>false")
    =COUNTIF(G2:G500,"")
    =COUNTIF(E2:E500,"2027-03-04")
    =COUNTIF(E2:E500,"<>2027-03-04")
    =COUNTIF(E2:E500,">=2027-03-04")
    =COUNTIF(E2:E500,DATE(2027,3,4))
    =COUNTIF(E2:E500,"<"&DATE(2027,3,4))
    =COUNTIF(E2:E500,">="&TODAY())
    =COUNTIF(E2:E500,"<"&TODAY()-30)
    =COUNTIF(E2:E500,">="&EDATE(TODAY(),-1))
    =COUNTIF(J2:J500,"<"&DATE(2027,3,4))
    =COUNTIF(E2:E500,"")
    =COUNTIF(E2:E500,"<>")
    =COUNTIF(B2:B500,">="&T2)
    =COUNTIF(B2:B500,T2)
    =COUNTIF(A2:A500,T3)
    =COUNTIF(A2:A500,"<>"&T3)
    =COUNTIF(A2:A500,T6)
    =COUNTIF(A2:A500,T3&"*")
    =COUNTIF(A2:A500,"*"&T3&"*")
    =COUNTIF(B2:B500,T9)
    =COUNTIF(A2:A500,T10)
    =COUNTIF(G2:G500,T5)
    =COUNTIF(G2:G500,T11)
    =COUNTIF(E2:E500,">="&T4)
    =COUNTIF(E2:E500,T4)
    =COUNTIF(A2:A500,T8)
    =COUNTIF(A2:A500,T16)
    =AVERAGEIF(A:A,"North",C:C)
    =AVERAGEIF(C:C,">5")
    =AVERAGEIFS(B:B,A:A,"North")
    =MINIFS(C:C,A:A,"North")
    =MAXIFS(C:C,A:A,"North")
    =MAXIFS(E:E,A:A,"North")
    =MINIFS(E:E,A:A,"North")
    =TODAY()-MAXIFS(E:E,A:A,"North")
    =SUMIFS(C:C,A:A,"North")/SUM(C:C)
    =SUMIFS(C:C,A:A,"North")/SUMIFS(C:C,A:A,"South")
    =SUMIFS(C:C,A:A,"North")+SUMIFS(D:D,A:A,"North")
    =COUNTIF(A:A,"North")/COUNTA(A:A)
    =COUNTIF(A:A,"North")/ROWS(A2:A500)
    =COUNTIF(A:A,"North")+COUNTIF(A:A,"South")
    =AVERAGEIF(A:A,"North",C:C)-AVERAGE(C:C)
    =MAXIFS(C:C,A:A,"North")-MINIFS(C:C,A:A,"South")
    =MAXIFS(E:E,A:A,"North")-MINIFS(E:E,A:A,"South")
    =SUMIFS(C:C,E:E,">="&DATE(2027,1,1),E:E,"<"&DATE(2028,1,1))
    =SUMIFS(C:C,B:B,">=1",B:B,"<=5")
    =SUMIFS(C:C,A:A,"North")/COUNTIFS(A:A,"North")
    =SUMPRODUCT(B2:B500,C2:C500)/SUMIFS(B2:B500,A2:A500,"x")
    =COUNTIF(A:A,"North")/COUNTUNIQUE(A:A)
    =COUNTIF(G:G,"truex")
    =COUNTIF(G:G,"xtrue")
    =COUNTIF(G:G,T18)
    =COUNTIF(E:E,"3/4/2027x")
    =COUNTIF(E:E,"x3/4/2027")
    =COUNTIF(E:E,"3/14/2027")
    =COUNTIF(E:E,"1/12/2027")
    =COUNTIF(E:E,"12/1/2027")
    =COUNTIF(E:E,"0/5/2027")
    =COUNTIF(E:E,"5/0/2027")
    =COUNTIF(E:E,"4/4/2027")
    =COUNTIF(E:E,"2027-12-01")
    =COUNTIF(E:E,"9999-12-31")
    =COUNTIF(E:E,"2027-00-05")
    =COUNTIF(E:E,"2027-13-05")
    =COUNTIF(E:E,"2027-04-00")
    =COUNTIF(E:E," 2027-04-01 ")
    =COUNTIF(E:E,DATE(2027,3,4)&"x")
    =COUNTIF(E:E,"x"&"y"&DATE(2027,3,4))
    =COUNTIF(A2:A9,"a**")
    =COUNTIF(A2:A9,"**a")
    =COUNTIF(A2:A9,"*a*b")
    =COUNTIF(A2:A9,"a*b*")
    =COUNTIF(A2:A9,"a*b")
    =COUNTIF(A2:A9,"N"&T5)
    =COUNTIF(C2:C9,">"&T1)
    =COUNTIF(C2:C9,">"&T7)
  `),
  'A row and a total at once': linesOf(`
    =C2/SUM(C:C)
    =B2/SUM(B:B)
    =C2-AVERAGE(C:C)
    =B2/COUNT(B:B)
    =B2/COUNTA(A:A)
    =C2=MAX(C:C)
    =C2-MIN(C2:C500)
    =C2-MIN(C$2:C$500)
    =E2-MIN(E:E)
    =IF(C2>AVERAGE(C:C),"above","below")
    =SUMIFS(C:C,A:A,A2)
    =SUMIF(A:A,A2,C:C)
    =COUNTIF(A:A,A2)
    =COUNTIF(A$2:A$500,A2)>1
    =IF(COUNTIF(A:A,A2)>1,"twice","once")
    =COUNTIFS(A:A,A2,B:B,B2)
    =AVERAGEIFS(C:C,A:A,A2)
    =MAXIFS(C:C,A:A,A2)
    =MAXIFS(E:E,A:A,A2)=E2
    =C2/SUMIFS(C:C,A:A,A2)
    =SUMIFS(C:C,A:A,A2)/SUM(C:C)
    =C2/SUM(C:C)*$T$2
    =LET(t,SUM(C:C),C2/t)
  `),
  Lookups: linesOf(`
    =XLOOKUP(L2,Products!A:A,Products!B:B)
    =XLOOKUP(L2,Products!A:A,Products!C:C)
    =XLOOKUP(L2,Products!A:A,Products!F:F)
    =XLOOKUP(L2,Products!A:A,Products!B:B,"none")
    =XLOOKUP(L2,Products!A:A,Products!C:C,0)
    =XLOOKUP(L2,Products!A:A,Products!C:C,B2)
    =XLOOKUP(L2,Products!A:A,Products!B:B,"none",0,1)
    =XLOOKUP(L2,Products!A:A,Products!B:B,,0)
    =XLOOKUP(L2,Products!A$2:A$99,Products!B$2:B$99)
    =XLOOKUP(L2,Products!A2:A99,Products!B2:B99)
    =XLOOKUP(I2,Products!C:C,Products!B:B)
    =XLOOKUP(L2&"-x",Products!A:A,Products!B:B)
    =XLOOKUP(L2&"*",Products!A:A,Products!B:B)
    =XLOOKUP(SUBSTITUTE(L2,"-",""),Products!A:A,Products!B:B)
    =XLOOKUP(B2+1,Products!C:C,Products!B:B)
    =VLOOKUP(L2,Products!A:E,2,FALSE)
    =VLOOKUP(L2,Products!A:E,3,0)
    =VLOOKUP(L2,Products!A2:E99,3,FALSE)
    =VLOOKUP(L2,Products!$A$2:$E$99,3,FALSE)
    =VLOOKUP(L2,Products!A:E,1,FALSE)
    =VLOOKUP(L2,Products!A:E,3,FALSE)*2
    =C2*VLOOKUP(L2,Products!A:E,5,FALSE)
    =IFNA(VLOOKUP(L2,Products!A:E,2,FALSE),"none")
    =IFNA(VLOOKUP(L2,Products!A:E,3,FALSE),0)
    =IFERROR(VLOOKUP(L2,Products!A:E,2,FALSE),"")
    =IFERROR(XLOOKUP(L2,Products!A:A,Products!E:E),0)*B2
    =IFNA(XLOOKUP(L2,Products!A:A,Products!B:B,"own"),"other")
    =INDEX(Products!B:B,MATCH(L2,Products!A:A,0))
    =INDEX(Products!B:B,MATCH(L2,Products!A:A,0),1)
    =INDEX(Products!B2:B99,MATCH(L2,Products!A2:A99,0))
    =INDEX(Products!B:B,MATCH(L2,Products!A:A,0))&"!"
    =VLOOKUP(L2,Products!A:E,2,FALSE)&" "&VLOOKUP(L2,Products!A:E,3,FALSE)
    =XLOOKUP(L2,Products!A:A,Products!E:E)-XLOOKUP(H2,Products!B:B,Products!E:E)
    =IF(VLOOKUP(L2,Products!A:E,3,FALSE)>100,"heavy","light")
    =IF(XLOOKUP(L2,Products!A:A,Products!B:B)="","no name","named")
    =ISBLANK(XLOOKUP(L2,Products!A:A,Products!B:B))
    =XLOOKUP(L2,Products!A:A,Products!D:D)
    =XLOOKUP(L2,Products!A:A,Products!B:B)=A2
    =A2&XLOOKUP(L2,Products!A:A,Products!C:C,0)
    =LET(p,XLOOKUP(L2,Products!A:A,Products!E:E),IF(p>5,p,5))
    =LET(k,L2,XLOOKUP(k,Products!A:A,Products!B:B))
    =XLOOKUP(L2,Products!A:A,Products!B:B,B2)
    =XLOOKUP(B2,Products!C:C,Products!E:E)
    =XLOOKUP(C2,Products!C:C,Products!E:E)
    =XLOOKUP(E2,Products!D:D,Products!E:E)
    =XLOOKUP(L2,Products!C:C,Products!E:E)
    =XLOOKUP("a*"&L2,Products!A:A,Products!E:E)
    =VLOOKUP($T$1,Products!A:E,3,FALSE)
    =HLOOKUP(L2,Products!A1:E9,2,0)
    =HLOOKUP(L2,Products!A1:E9,2,)
  `),
  LET: linesOf(`
    =LET(x,B2,x*x)
    =LET(x,B2+1,x*2)
    =LET(x,B2+1,y,x*2,y*x)
    =LET(x,B2>1,IF(x,1,0))
    =LET(x,"a",A2&x)
    =LET(x,5,B2+x)
    =LET(date,B2+1,date*2)
    =LET(sales,B2+1,sales*2)
    =LET(größe,B2+1,größe*2)
    =LET(x,B2+1,x)*2
    =LET(x,LET(y,B2+1,y*2),x+1)
    =IF(B2>1,LET(x,B2+1,x*2),0)
    =LET(r,C:C,SUM(r)/COUNT(r))
    =LET(x,B2,x,C2,x)
    =LET(x,B2+1,LET(X,3,x))
    =LET(x,TRUE,IF(x,B2,0))
    =LET(x.y,B2,x_y,C2,x.y+x_y)
    =LET(X.Y,B2,x_y,C2,X.Y+x_y)
    =LET(date,B2,date+1)
    =LET(sales,B2,sales*2)
    =LET(é,B2,é+1)
    =LET(x,L2,XLOOKUP(x,Products!A:A,Products!B:B))
  `),
  'What is refused': linesOf(`
    =OFFSET(B2,1,0)
    =INDIRECT("B2")
    =ROW()
    =ADDRESS(1,2)
    =MATCH(L2,Products!A:A,0)
    =COLUMNS(A2:C2)
    =CELL("row",B2)
    =FILTER(B2:B9,C2:C9>1)
    =SORT(B2:B9)
    =TEXTSPLIT(A2,"-")
    =TRANSPOSE(A2:A9)
    =TEXT(E2,"yyyy")
    =LAMBDA(x,x*2)(B2)
    =MAP(B2:B9,LAMBDA(x,x*2))
    =LOOKUP(L2,Products!A:A,Products!B:B)
    =MEDIAN(C:C)
    =ROUNDUP(C2,0)
    =B2*TaxRate
    =[Budget.xlsx]Jan!B2
    =SUM(A2#)
    =@B2:B9
    =1E999
    =#REF!+B2
    =B2:B9
    =SUM(B2:B9 C2:C9)
    =SUM((B2:B9,D2:D9))
    =SUM({1,2,3})
    {=SUM(B2:B9*C2:C9)}
    =B3-B2
    =IF(A2=A1,C2,0)+B2
    =SUM(B$2:B2)
    =SUM(B2:D2)
    =SUM(B2,C2)
    =SUM(B2:C500)
    =SUM(B2:I2)
    =SUM(D2:B2)
    =AVERAGE(B2:C500)
    =SUM(B:B,C:C)
    =SUM(B2:B9*C2:C9)
    =SUM(5)
    =SUM(2:9)
    =AVERAGE(B2)
    =SUM(A:A)
    =MAX(G:G)
    =COUNT(A:A)
    =SUM(E:E)
    =AVERAGE(E:E)
    =SUMIFS(C3:C9,A2:A8,"North")
    =SUMIFS(C:C,A:A,B2)
    =SUMIFS(C:C,H:H,A2)
    =SUMIFS(C:C,A:A,A2,B:B,">5")
    =COUNTIF(A:A,"<>"&A2)
    =COUNTIF(A:A,A2&"*")
    =COUNTIF(A:A,LEFT(A2,2))
    =COUNTIF(A:A,A2:A9)
    =COUNTIF(A:A,100)
    =COUNTIF(A:A,"007")
    =COUNTIF(A:A,T12)
    =COUNTIF(A:A,TRUE)
    =COUNTIF(A:A,T10)
    =COUNTIF(A:A,"<>"&T3)
    =COUNTIFS(A:A,"<>"&A2)
    =MIN(E:E)
    =XLOOKUP(L2,Products!A:A,Products!B:B)
    =COUNTIF(B:B,TRUE)
    =COUNTIF(B:B,"many")
    =COUNTIF(B:B,">")
    =COUNTIF(G:G,"x")
    =COUNTIF(G:G,1)
    =COUNTIF(G:G,">TRUE")
    =COUNTIF(B:B,DATE(2027,3,4))
    =COUNTIF(E:E,5)
    =COUNTIF(E:E,">=3/4/2027")
    =COUNTIF(E:E,"13/4/2027")
    =COUNTIF(E:E,"3/3/2027")
    =COUNTIF(E:E,"March")
    =COUNTIF(E:E,T14)
    =COUNTIF(E:E,"a"&DATE(2027,3,4))
    =COUNTIF(E:E,">="&DATE(2027,3,4)&"")
    =COUNTIF(A:A,"N*th")
    =COUNTIF(A:A,"<>N*th*")
    =COUNTIF(A:A,"*?")
    =COUNTIF(A:A,LEN(T3)&"x")
    =C2/SUMIFS(C:C,A:A,"North")
    =C2/ROWS(C:C)
    =ROWS(A:A)
    =ROWS(UNIQUE(A2:A9,TRUE))
    =ROWS(UNIQUE(A2:B9))
    =ROWS(5)
    =SUMPRODUCT(B2:B9)
    =SUMPRODUCT(B2:B9,C2:C9,D2:D9)
    =SUMPRODUCT(A2:A9,C2:C9)
    =SUMPRODUCT(B2:B9,C3:C10)
    =SUMPRODUCT((A2:A9="North")*C2:C9)
    =SUM(C:C)/SUM(Products!E:E)
    =C2*Products!E2
    =VLOOKUP(L2,Products!A:E,3,FALSE)/SUM(C:C)
    =VLOOKUP(L2,Products!A:E,3)
    =VLOOKUP(L2,Products!A:E,3,TRUE)
    =VLOOKUP(L2,Products!A:E,B2,FALSE)
    =VLOOKUP(L2,Products!A:E,0,FALSE)
    =VLOOKUP(L2,Products!A:C,4,FALSE)
    =VLOOKUP("P-01",Products!A:E,3,FALSE)
    =VLOOKUP(L2,Products!A$2:E99,3,FALSE)
    =VLOOKUP("*"&L2,Products!A:E,3,FALSE)
    =VLOOKUP(B2,Products!A:E,3,FALSE)
    =VLOOKUP(L2,B2,1,FALSE)
    =HLOOKUP(L2,Products!A1:E9,2,FALSE)
    =HLOOKUP(L2,Products!A1:E9,2,TRUE)
    =HLOOKUP(L2,Products!A1:E9,2)
    =XLOOKUP(L2,Products!A:A,Products!B:B,,-1)
    =XLOOKUP(L2,Products!A:A,Products!B:B,,2)
    =XLOOKUP(L2,Products!A:A,Products!B:B,,0,-1)
    =XLOOKUP(L2,Products!A:A,Products!B:C)
    =XLOOKUP(L2,Products!A:A,Products!C:C,"none")
    =XLOOKUP(L2,Products!A2:A9,Products!B3:B10)
    =XLOOKUP(E2,Products!A:A,Products!B:B)
    =INDEX(B2:B9,3)
    =INDEX(Products!A:C,MATCH(L2,Products!A:A,0),2)
    =INDEX(Products!B:B,MATCH(L2,Products!A:A))
    =INDEX(Products!B:B,MATCH(L2,Products!A:A,0),2)
    =INDEX(Products!B2:B9,MATCH(L2,Products!A3:A10,0))
    =IF(B2>1,5)
    =IF(B2>1,"many",0)
    =IF(B2>1,E2,0)
    =IF(A2,1,0)
    =IF(E2,1,0)
    =IF(B2>1,G2,"x")
    =A2>5
    =B2="many"
    =E2=A2
    =G2=1
    =B2=G2
    =A2+1
    =E2*2
    =5-E2
    =E2+F2
    =E2+0.5
    =E2+C2
    =E2+A2
    =K2-J2
    =K2-E2
    =F2-5+E2
    =ABS(E2)
    =A2&E2
    =A2&C2
    =A2&G2
    =A2&(B2*0.5)
    =A2&(F2>E2)
    =LEFT(B2,2)
    =LEFT(A2,B2)
    =LEFT(A2,-1)
    =LEFT(A2,1.5)
    =MID(A2,0,2)
    =MID(A2,2,B2)
    =LEN(C2)
    =SUBSTITUTE(A2,"-","",2)
    =DATE(2027,2,30)
    =DATE(2027,,1)
    =DATE(1899,1,1)
    =DATE(B2,3,4)
    =YEAR(B2)
    =MONTH(A2)
    =WEEKDAY(E2,3)
    =WEEKDAY(B2)
    =EDATE(E2,1.5)
    =EDATE(E2,C2)
    =EDATE(J2,1)
    =EOMONTH(J2,1)
    =ROUND(C2,1.5)
    =ROUND(C2,D2)
    =ISBLANK(B2+1)
    =ISBLANK(5)
    =A2>""
    =(B2+1)=""
    =IFERROR(B2*C2,0)
    =IFERROR(SUM(C:C),0)
    =IFERROR((B2/C2)/D2,0)
    =IFERROR(B2/C2)
    =IFNA(B2/C2,0)
    =NOT(A2)
    =AND(A2="x",H2)
    =TaxRate:Rate
    =NOW()-E2
    =SUM(ABS(B2:B9))
    =A2&MYTAX(C2)
  `),
  'What cannot be read': [
    '',
    '=',
    '=SUM(B2',
    '=B2)',
    '=B2+',
    '=IF(B2>1,"x)',
    '=SUM(B2;B3',
    '=IF()',
    '=B2 C2',
    'B2*2',
    "=Products'!B2",
  ],
  'What is too much': [
    `=${Array.from({ length: 41 }, (_, at) => `$T${at + 1}`).join('+')}`,
    `=LET(x,A2&"${'y'.repeat(5000)}",x${'&x'.repeat(8)})`,
    `=B2${'+1'.repeat(402)}`,
  ],
  'With ";" between the parts': linesOf(`
    =COUNTIF(A2:A9;"x"&T1)
    =COUNTIF(C2:C9;">"&T1)
    =IF(B2>1,5;C2;0)
    =ROUND(C2;2)
    =COUNTIF(C2:C500;">1,5")
    =COUNTIF(C2:C500;">="&1,5)
    =C2*$T$15
    =COUNTIF(C2:C500;">="&T15)
  `),
};

export const BETWEEN_SHEETS = {
  sheets: [
    ...linesOf(`
      =SUM(A1:A9)*2
      =A1:A10*2
      =SUM(A1:A3*B1:B3)
      {=SUM(A1:A3*B1:B3)}
      =SUMPRODUCT(A1:A3*B1:B3)
      =SUM(IF(A1:A9>1,B1:B9))
      =SUM(--(A1:A9="x"))
      =SUM(A1:A9%)
      =LEN(A1:A9)
      =SUM(LEN(A1:A9))
      =INDEX(A1:A9,MATCH(1,(B1:B9="x")*(C1:C9="y"),0))
      =XLOOKUP(E1:E3,A1:A9,B1:B9)
      =SUM(SUMIF(A1:A9,{"x","y"},B1:B9))
      =SUM(SUMIFS(B1:B9,A1:A9,{"x","y"}))
      =MATCH(A1:A3,B1:B9,0)
      =SUM(COUNTIF(A1:A9,A1:A9))
      =LET(a,A1:A9*2,SUM(a+1))
      =SUM(UNIQUE(A1:A9)*2)
      =SUM(Sales[Amount]*2)
      =CONCAT(A1,B1)
      =CONCAT(A1)
      =CONCAT(A1,B1,C1)
      =CONCAT(A1:A9)
      =CONCAT(A1:A9,"-",B1)
      =CONCATENATE(A1,B1)
      =CONCATENATE(A1:A3)
      =CONCATENATE(A1)
      =TEXTJOIN(", ",TRUE,A1:A9)
      =FILTER(A1:B9,C1:C9>1)
      =FILTER(A1:B9,C1:C9>1,"none")
      =FILTER(A1:B9,(C1:C9>1)*(B1:B9="x"),"")
      =SUM(FILTER(A1:A9,B1:B9="x",0))
      =SORT(A1:B9)
      =SORT(A1:B9,2)
      =SORT(A1:B9,2,1)
      =SORT(A1:B9,2,-1)
      =SORT(A1:B9,,-1)
      =SORT(A1:B9,2,D1)
      =SORT(A1:B9,2,1,FALSE)
      =SORT(A1:B9,2,-1,TRUE)
      =SORT(A1:B9,{1,2},{1,-1})
      =SORTBY(A1:B9,B1:B9)
      =SORTBY(A1:B9,B1:B9,-1)
      =SORTBY(A1:B9,B1:B9,1,A1:A9,-1)
      =SORTBY(A1:B9,LEN(A1:A9),-1)
      =UNIQUE(A1:A9)
      =ROWS(UNIQUE(A1:A9))
      =TEXTBEFORE(A1,"-")
      =TEXTAFTER(A1,"-")
      =TEXTAFTER(A1,", ")
      =TEXTAFTER(A1,B1)
      =IFNA(TEXTBEFORE(A1,"-"),A1)
      =IFNA(TEXTAFTER(A1&"x","-"),"")
      =IFERROR(TEXTAFTER(A1,"-"),"")
      =TEXTBEFORE(A1,"-",2)
      =TEXTBEFORE(A1,{"-","+"})
      =TEXTSPLIT(A1,"-")
      =TEXTSPLIT(A1,", ")
      =TEXTSPLIT(A1,"-","+")
      =TEXTSPLIT(A1,{"-","+"})
      =REGEXEXTRACT(A1,"[0-9]+")
      =REGEXEXTRACT(A1,"no ([0-9]+)")
      =REGEXEXTRACT(A1,"\\([0-9]+\\)")
      =REGEXEXTRACT(A1,"[(]x")
      =REGEXEXTRACT(A1,"(?:a|b)c")
      =REGEXEXTRACT(A1,"[0-9]+",1)
      =REGEXEXTRACT(A1,B1)
      =REGEXREPLACE(A1,"[0-9]","")
      =REGEXREPLACE(A1,"[0-9]","",1)
      =REGEXTEST(A1,"x")
      =NUMBERVALUE(A1,",",".")
      =AGGREGATE(9,6,A1:A9)
      =SUM(A2#)
      =@A1:A9
      =Sales[@Amount]*2
      =SUM([Amount])
      =SUM(Sales[Amount])
      =SUM(A.:.A)
      =SUM([Budget.xlsx]Jan!A1:A9)
      =TaxRate*2
      =INDEX(A1:C9,2,0)
      =INDEX(A1:C9,2)
      =INDEX(A1:C9,2,3,1)
      =VLOOKUP(A1,B:D,2,FALSE)
      =VLOOKUP(A1:A3,B:D,2,FALSE)
      =XLOOKUP(A1,B:B,C:C,"none",0,-1)
      =LET(x,A1*2,x+1)
      =LAMBDA(x,x*2)(A1)
      =MAP(A1:A9,LAMBDA(x,x*2))
      =VSTACK(A1:A9,B1:B9)
      =SEQUENCE(5)
      =TRANSPOSE(A1:B9)
      =DATE(1900,1,31)
      =DATE(1900,2,29)
      =DATE(1900,3,1)
      =DATE(2027,3,4)
      =RANK.EQ(A1,A1:A9)
      =ISBLANK(A1)
      =IFS(A1>1,"x",TRUE,"y")
      =TEXT(A1,"yyyy-mm-dd")
      =ROUND(A1,2)
      =ROUND(A1;2)
      =TEXTJOIN("-";TRUE;{1\\2;3\\4})
      =IFERROR(A1/B1,0)
      =SUBTOTAL(109,A1:A9)
      =  SUM( A1:A9 )
      =SUM(A1:A9
      =INDEX(A1:C9,0,2)*2
      =INDEX(A1:C9,,2)*2
      =INDEX(A1:C9,2,3)*2
      =-A1:A3
      =A1:A3%
      =SUM(-A1:A3)
      =IF(A1:A3>1,1,2)
      =IFS(A1:A3>1,1,TRUE,2)
      =COUNTIFS(A1:A9,B1:B3)
      =SUMIFS(B1:B9,A1:A9,C1:C3)
      =LET(a,A1:A3,b,a*2,SUM(b))
      =LET(a,A1,a*2)
      =SUM(NUMBERVALUE(A1),A2#)
    `),
    '=TEXTBEFORE(A1,"-")&\n  TEXTAFTER(A1,"+")',
    '=A1&"a\u200bb"',
  ],
  excel: linesOf(`
    =ARRAYFORMULA(A1:A9*2)
    =ARRAYFORMULA(SUM(A1:A3*B1:B3))
    =SUM(ARRAYFORMULA(A1:A9*2))
    =2*ARRAYFORMULA(A1:A3+1)
    =-ARRAYFORMULA(A1:A3+1)
    =ARRAYFORMULA(A1:A9)&"x"
    =ARRAYFORMULA(IF(A2:A="","",B2:B*2))
    =SUM(A1:A3*B1:B3)
    =A1:A9*2
    =SUM(A2:A)
    =SUM(A2:2)
    =SUM(Sheet2!A2:B)
    =FILTER(A1:B9,C1:C9>1)
    =FILTER(A1:B9,C1:C9>1,B1:B9="x")
    =FILTER(A1:B9,C1:C9>1,B1:B9="x",A1:A9<>"")
    =IFNA(FILTER(A1:B9,C1:C9>1),"none")
    =IFNA(FILTER(A1:B9,C1:C9>1,B1:B9="x"),"none")
    =IFNA(ARRAYFORMULA(FILTER(A1:B9,C1:C9>1)),"none")
    =IFNA(SORT(FILTER(A1:B9,C1:C9>1)),"none")
    =IFNA(SUM(IFNA(FILTER(A1:A9,C1:C9>1),0)),"none")
    =IFERROR(FILTER(A1:B9,C1:C9>1),"none")
    =IFERROR(A1/B1)
    =IFERROR(A1/B1)+1
    =IFERROR(A1/B1)&"x"
    =SUM(IFERROR(A1/B1),2)
    =ROUND(IFERROR(A1/B1),2)
    =IFERROR(A1/B1)>0
    =IFERROR(A1/B1)=0
    =INDEX(A2:C,2)
    =CONCATENATE(A1,B1)
    =CONCATENATE(A1:A3,"x")
    =IFERROR(A1/B1,0)
    =SORT(A1:B9)
    =SORT(A1:B9,2,TRUE)
    =SORT(A1:B9,2,FALSE)
    =SORT(A1:B9,2,D1)
    =SORT(A1:B9,D1,TRUE)
    =SORT(A1:B9,1,TRUE,2,FALSE)
    =SORT($A$1:$C$9,3,TRUE,1,FALSE)
    =SORT(Data!A1:C9,3,TRUE,1,FALSE)
    =SORT(A1:B9,3,TRUE,1,FALSE)
    =SORT(A1:B9,B1:B9,FALSE)
    =SORT(A1:B9,B1:B9,FALSE,1,TRUE)
    =SORT(FILTER(A1:B9,C1:C9>1),1,TRUE,2,FALSE)
    =UNIQUE(A1:A9)
    =COUNTUNIQUE(A1:A9)
    =COUNTUNIQUE(A:A)
    =COUNTUNIQUE(A2:A)
    =COUNTUNIQUE(Sales[Region])
    =COUNTUNIQUE(A1:B9)
    =COUNTUNIQUE(A1:A9,B1:B9)
    =COUNTUNIQUE(A1)
    =COUNTUNIQUE(FILTER(A1:A9,B1:B9=1))
    =SPLIT(A1,"-")
    =SPLIT(A1,", ")
    =SPLIT(A1,"""")
    =SPLIT(A1,"--")
    =SPLIT(A1,B1)
    =SPLIT(A1,"")
    =SPLIT(A1,"-",FALSE)
    =INDEX(SPLIT(A1,"-"),2)
    =INDEX(SPLIT(A1,"-"),1,2)
    =REGEXMATCH(A1,"x")
    =REGEXEXTRACT(A1,"[0-9]+")
    =REGEXEXTRACT(A1,"no ([0-9]+)")
    =REGEXEXTRACT(A1,"(a)(b)")
    =REGEXEXTRACT(A1,"(?P<year>[0-9]+)")
    =REGEXEXTRACT(A1,"(?i)x")
    =REGEXEXTRACT(A1,B1)
    =REGEXREPLACE(A1,"[0-9]","")
    =QUERY(A1:C9,"select A")
    =IMPORTRANGE("address","A1:B9")
    =INDEX(A1:C9,2)
    =INDEX(A1:C9,2,1)
    =INDEX(A1:A9,2)
    =INDEX(A1:C1,2)
    =INDEX(A:C,2)
    =INDEX(A1:C9)
    =ROUND(A1)
    =ROUNDUP(A1)
    =ROUNDDOWN(A1)
    =CEILING(A1)
    =FLOOR(A1)
    =TRUNC(A1)
    =ROUND(A1,2)
    =CONCAT(A1,B1)
    =CONCATENATE(A1:A3)
    =JOIN("-",A1:A3)
    =TEXTJOIN("-",TRUE,A1:A3)
    ={A1:A3;B1:B3}
    ={1,2;3,4}
    ={1,2;SUM(A1:A2),3}
    =SUM({1,2,3})
    =COUNTBLANK(A1:A3,C1:C3)
    =XLOOKUP(A1,B:B,C:C)
    =LET(x,A1,x*2)
    =LAMBDA(x,x*2)(A1)
    =IFS(A1>1,"x",TRUE,"y")
    =TEXTJOIN("",TRUE,"XLOOKUP(",'LET(x)'!A1)
    =RANK.EQ(A1,A1:A9)
    =DAYS(A1,B1)
    =SUM(A1:A9)
    =DATE(1900,2,1)
    =GOOGLETRANSLATE(A1)
    =REGEXEXTRACT(A1,"[(]([0-9])[)]")
    =REGEXEXTRACT(A1,"[^)]+(a)")
    =REGEXEXTRACT(A1,"(?<y>a)")
    =REGEXEXTRACT(A1,"a(?:b)")
    =REGEXEXTRACT(A1,"a(?=b)")
    =REGEXEXTRACT(A1,"x??(a)")
    =COUNTUNIQUE(5)
    =COUNTUNIQUE(Sales[[A]:[B]])
    =SORT(A1:B9,2,)
    =SORT(A1:B9,0,TRUE)
    =SORT(A1:B9,2)
    =DATE(1900,1,31)*2
    =DATE(A1,1,1)
    =5*DATE(1900,1,5)
    =-DATE(1900,1,5)
    =DATE(1900,1,5)%
    =IFERROR(A1/B1;0)
    =ROUND(A1/B1;2)
    =SPLIT(A1;"-+")
    =ROUND(1,5)
    =SUM(Sales[Amount])
  `),
};

const NORTH = '=SUMIFS(C2:C500,A2:A500,"North")';
const COLUMNS = {
  'C2:C500': {
    ...{ table: 'sales', column: 'price', kind: 'number', empties: 'yes' },
  },
  'A2:A500': {
    ...{ table: 'sales', column: 'region', kind: 'text', empties: 'no' },
  },
};
const LOOKUP = '=VLOOKUP(L2,Products!A:C,3,FALSE)';
const FIRST = 'The first column of Products!A:C';
const THIRD = 'The third column of Products!A:C';
const CODE = { table: 'sales', column: 'code', kind: 'text', empties: 'no' };

// [name, the item, what is filled in for each cell, or 'all'].
export const STATES = [
  ['nothing yet', {}],
  ['only "="', { formula: ' = ', to: 'mysql' }],
  ['a formula', { formula: NORTH }],
  ['to the same program', { formula: NORTH, to: 'excel' }],
  ['not closed', { formula: '=SUM(B2', to: 'dax' }],
  ['refused', { formula: '=OFFSET(B2,1,0)', to: 'dax' }],
  [
    'refused, with a long part',
    { formula: `=IFERROR(A2&"${'y'.repeat(80)}",0)`, to: 'mysql' },
  ],
  ['no table yet', { formula: NORTH, to: 'postgresql' }],
  [
    'no column yet',
    { formula: NORTH, to: 'postgresql', table: 'sales' },
    { 'C2:C500': { table: 'sales' }, 'A2:A500': { table: 'sales' } },
  ],
  [
    'no kind yet',
    { formula: NORTH, to: 'postgresql', table: 'sales' },
    {
      'C2:C500': { table: 'sales', column: 'price' },
      'A2:A500': { table: 'sales' },
    },
  ],
  [
    'one column to go',
    { formula: NORTH, to: 'postgresql', table: 'sales' },
    { ...COLUMNS, 'A2:A500': { table: 'sales' } },
  ],
  ['to look at', { formula: NORTH, to: 'postgresql', table: 'sales' }, COLUMNS],
  [
    'to look at, in DAX',
    { formula: NORTH, to: 'dax', table: 'Sales 2027' },
    {
      'C2:C500': { ...COLUMNS['C2:C500'], table: 'Sales 2027' },
      'A2:A500': { ...COLUMNS['A2:A500'], table: 'Sales 2027' },
    },
  ],
  [
    'to try',
    {
      ...{ formula: NORTH, to: 'postgresql', table: 'sales' },
      keep: 'Regions are always written the same way, "North"',
    },
    COLUMNS,
  ],
  [
    'converted',
    {
      ...{ formula: NORTH, to: 'postgresql', table: 'sales' },
      ...{ keep: 'Fine', tested: 'yes', testedNote: 'on the rows of March' },
    },
    COLUMNS,
  ],
  [
    'not tried, with a note',
    {
      ...{ formula: NORTH, to: 'mysql', table: 'sales' },
      ...{ keep: 'Fine', tested: 'no', testedNote: 'no time yet' },
    },
    COLUMNS,
  ],
  [
    'nothing differs',
    { formula: '=C2*2', to: 'mysql', table: 'sales', keep: 'Old words' },
    'all',
  ],
  ['a row in DAX', { formula: '=C2*2', to: 'dax', table: 'sales' }, 'all'],
  [
    'both in DAX',
    { formula: '=C2/SUM(C:C)', to: 'dax', table: 'sales' },
    'all',
  ],
  [
    'only capital letters differ, in DAX',
    { formula: '=A2="North"', to: 'dax', table: 'sales' },
    'all',
  ],
  [
    'a lookup without a table',
    { formula: LOOKUP, to: 'mysql', table: 'sales' },
  ],
  [
    'a lookup without its second table',
    { formula: LOOKUP, to: 'mysql', table: 'sales' },
    { L2: CODE },
  ],
  [
    'a lookup with its columns',
    { formula: LOOKUP, to: 'mysql', table: 'sales' },
    {
      L2: CODE,
      [FIRST]: { ...CODE, table: 'products' },
      [THIRD]: { table: 'products', column: 'Weight in "kg"', kind: 'whole' },
    },
  ],
  [
    'a value for every row',
    { formula: '=C2*$F$1', to: 'postgresql', table: 'sales' },
    { C2: COLUMNS['C2:C500'] },
  ],
  [
    'a value as a column',
    { formula: '=C2*$F$1', to: 'postgresql', table: 'sales' },
    { C2: COLUMNS['C2:C500'], $F$1: { kind: 'number', column: 'x' } },
  ],
  [
    'a value that is filled in',
    { formula: '=C2*$F$1', to: 'postgresql', table: 'sales' },
    { C2: COLUMNS['C2:C500'], $F$1: { kind: 'value', value: '=1+1' } },
  ],
  [
    'a table with its columns',
    { formula: '=SUM(Sales[Amount])', to: 'sqlserver' },
    { 'Sales[Amount]': { kind: 'whole', empties: 'no' } },
  ],
  [
    'names with signs',
    { formula: '=A2&H2', to: 'postgresql', table: 'My sales' },
    {
      A2: { table: 'My sales', column: 'a "b" c', kind: 'text', empties: 'no' },
      H2: { table: 'My sales', column: 'order', kind: 'text', empties: 'no' },
    },
  ],
  [
    'names with signs, in SQL Server',
    { formula: '=A2&H2', to: 'sqlserver', table: 'dbo.My sales' },
    {
      A2: {
        table: 'dbo.sales',
        column: 'a [b] c',
        kind: 'text',
        empties: 'no',
      },
      H2: { table: 'dbo.sales', column: 'Order', kind: 'text', empties: 'no' },
    },
  ],
  [
    'names with signs, in MySQL',
    { formula: '=A2&H2', to: 'mysql', table: 'shop.sales' },
    {
      A2: { table: 'shop.sales', column: 'a`b', kind: 'text', empties: 'no' },
      H2: {
        table: 'shop.sales',
        column: 'Region',
        kind: 'text',
        empties: 'no',
      },
    },
  ],
  [
    'names with signs, in DAX',
    { formula: '=A2&H2', to: 'dax', table: "Bob's date" },
    {
      A2: { table: "Bob's date", column: 'a]b', kind: 'text', empties: 'no' },
      H2: {
        table: "Bob's date",
        column: 'Region',
        kind: 'text',
        empties: 'no',
      },
    },
  ],
  ['between two sheets', { formula: '=SUM(A1:A9)', to: 'sheets' }],
  [
    'between two sheets, with something new',
    { formula: '=XLOOKUP(A1,B:B,C:C)', from: 'sheets', to: 'excel' },
  ],
  [
    'on two lines',
    { formula: '=IF(A1>1,\n  "x",\n  "y")', to: 'sheets', tested: 'yes' },
  ],
];

// Left out of said.txt: what the converter answers for these is wrong, or a sentence with
// it is untrue. Once a rule is repaired, take its formula off this list and read the
// answer.
export const NOT_APPROVED = linesOf(`
  =CONCATENATE(A2)
  =INT(C2)
  =INT(-C2)
  =MOD(B2,3)
  =10-MOD(B2,3)
  =MOD(-B2,3)*2
  =IF(XLOOKUP(L2,Products!A:A,Products!B:B)="","no name","named")
  =MAX(E:E)
  =MIN(E:E)
  =TODAY()-MAX(E:E)
  =COUNTIF(A:A,T10)
  =COUNTIF(A:A,"<>"&T3)
  =SUMIFS(C:C,A:A,A2)
  =0^0
  =SUM(B2)
  =SUM(5)
  =ROWS(5)
  =VLOOKUP(L2,Products!A$2:E99,3,FALSE)
  =VLOOKUP(L2,Products!A:E,0,FALSE)
  =COUNTIF(G:G,">TRUE")
  =A2&INT(C2)
  =A2&C2
  =SORT(A1:B9,2,1,FALSE)
  =SUM([Amount])
  =CONCATENATE(A1:A3)
  =CONCATENATE(A1:A3,"x")
  =SUM(IFERROR(A1/B1),2)
  =ROUND(IFERROR(A1/B1),2)
  =IFERROR(A1/B1)>0
  =IFERROR(A1/B1)=0
  =INDEX(A:C,2)
  =COUNTUNIQUE(A:A)
  =COUNTUNIQUE(A2:A)
  =COUNTUNIQUE(A1)
  =COUNTUNIQUE(5)
  =SWITCH(G2,FALSE,"open","paid")
  =COUNTUNIQUE(FILTER(A1:A9,B1:B9=1))
  =SPLIT(A1,"")
`);

// Lines of "What differs" that are true for most formulas, and not for all.
const LAST =
  'In DAX, BLANK < 1 and BLANK = "" are true, so an IF takes its first answer.';
export const DOUBTED = {
  empty:
    'It names COALESCE, also when the result has none, as for ISBLANK(B2).',
  rounding: 'In DAX nothing makes an exact number first.',
  nothing: LAST,
  norows: LAST,
  norule: LAST,
  zero: LAST,
};
