# Ten DAX formulas to try in Power BI

The formula converter made these, and nobody has run them yet. It takes about 15 minutes in Power BI Desktop.

1. Open a new report. Under "Modeling", choose "New table", paste the first block and press Enter. Do the same with the second block. Leave out a relationship between the two, if Power BI makes one.

```dax
sales = DATATABLE("id", INTEGER, "region", STRING, "day", DATETIME, "qty", INTEGER, "price", DOUBLE, "amount", DOUBLE, "product", STRING, {
  {1, "North", "2027-03-01", 2, 1.5, 10, "B7"},
  {2, "South", "2027-02-28", BLANK(), 4, 40, "A1"},
  {3, "North", "2027-12-31", 2, 4, 20, "Q1"},
  {4, "South", "2027-01-15", 0, 0.75, BLANK(), "B7"}
})
```

```dax
products = DATATABLE("code", STRING, "name", STRING, {{"A1", "Cap"}, {"B7", "Mug"}})
```

2. Make the first six as a new column in the table "sales", and the last four as a new measure, each in a card. Give each its own name, such as "a1", and paste what is under it behind the "=".
3. Compare with the answers. Sort the table by "id". Write down the number of each one that differs or shows an error, with what it shows.

## 1. Calculated column

Made from `=C2*D2`

```dax
COALESCE(sales[qty], 0) * sales[price]
```

The answers for id 1, 2, 3 and 4: 3, 0, 8, 0.

## 2. Calculated column

Made from `=E2/C2`

```dax
DIVIDE(COALESCE(sales[amount], 0), COALESCE(sales[qty], 0))
```

The answers for id 1, 2, 3 and 4: 5, empty, 10, empty.

## 3. Calculated column

Made from `=IF(AND(B2>=DATE(2027,3,1),D2>1),"new","old")`

```dax
IF(sales[day] >= DATE(2027, 3, 1) && sales[price] > 1, "new", "old")
```

The answers for id 1, 2, 3 and 4: new, old, new, old.

## 4. Calculated column

Made from `=ROUND(D2*15%,2)`

```dax
ROUND(sales[price] * (15 / 100), 2)
```

The answers for id 1, 2, 3 and 4: 0.23, 0.6, 0.6, 0.11.

## 5. Calculated column

Made from `=XLOOKUP(F2,Products!A:A,Products!B:B,"none")`

```dax
LOOKUPVALUE(products[name], products[code], sales[product], "none")
```

The answers for id 1, 2, 3 and 4: Mug, Cap, none, Mug.

## 6. Calculated column

Made from `=SUMIFS(E:E,A:A,A2)`

```dax
CALCULATE(SUM(sales[amount]), ALLEXCEPT(sales, sales[region]))
```

The answers for id 1, 2, 3 and 4: 30, 40, 30, 40.

## 7. Measure

Made from `=SUMIFS(E:E,A:A,"South",D:D,">=1")`

```dax
COALESCE(CALCULATE(SUM(sales[amount]), KEEPFILTERS(sales[region] = "South"), KEEPFILTERS(sales[price] >= 1)), 0)
```

The answer: 40.

## 8. Measure

Made from `=COUNTIF(E:E,"<100")`

```dax
COALESCE(CALCULATE(COUNTROWS(sales), KEEPFILTERS(sales[amount] < 100 && NOT ISBLANK(sales[amount]))), 0)
```

The answer: 3.

## 9. Measure

Made from `=AVERAGEIF(A:A,"North",E:E)`

```dax
CALCULATE(AVERAGE(sales[amount]), KEEPFILTERS(sales[region] = "North"))
```

The answer: 15.

## 10. Measure

Made from `=LET(total,SUM(E:E),tax,total*0.2,total+tax)`

```dax
VAR total = COALESCE(SUM(sales[amount]), 0)
VAR tax = total * 0.2
RETURN total + tax
```

The answer: 84.

## Three things that nobody could confirm

- `x = 5 + LOOKUPVALUE(sales[price], sales[id], 99)` as a new column: 5, or an error?
- `z = SQRT(-1)` as a new column: an error for the whole column, or only empty cells?
- Click on "North" in a chart of the regions. Number 7 should then show 0, because its own condition comes on top of the filter.
