import Cell, { Named } from './Cell.jsx';
import Press from './Press.jsx';
import styles from './Fields.module.css';
import { useStay } from './useStay.js';

const isProduct = ({ part }) => part.startsWith('product');

// What is asked once for the whole item: the products of a vendor scorecard, and the
// reason of a process map.
export default function Fields({ work }) {
  const { tool, item, fields, offered, openField, changeField, leave } = work;
  const [isIn, stay] = useStay(leave);
  if (fields.length === 0) return null;
  const show = (field) => (
    <Named
      key={field.part}
      name={field.label}
      isAbove={!isProduct(field)}
      className={field.choices ? styles.short : ''}
    >
      <Cell
        owner={item.id}
        cell={field}
        label={field.label}
        onChange={changeField}
      />
    </Named>
  );
  const products = fields.filter(isProduct);
  return (
    <section
      {...stay}
      className={`${styles.fields} ${isIn ? styles.in : ''}`}
      aria-label={tool.fieldsHeading ?? 'About this map'}
      data-fields
    >
      {products.length > 0 && (
        <div className={styles.products}>
          {products.map(show)}
          {offered && (
            <Press
              className={styles.offer}
              onClick={() => openField(offered.part)}
            >
              {offered.words}
            </Press>
          )}
        </div>
      )}
      {fields.filter((field) => !isProduct(field)).map(show)}
    </section>
  );
}
