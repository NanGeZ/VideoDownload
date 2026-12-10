/** 商品与苗木档案 IPC */
import { handle } from './helpers';
import { session } from '../session';
import { getDb } from '../db';
import {
  batchCreatePlants,
  deletePlant,
  deleteProduct,
  importPlants,
  listPlants,
  listProducts,
  plantExportRows,
  savePlant,
  saveProduct,
  type BatchCreateInput,
  type PlantInput,
  type PlantQuery,
  type ProductInput,
  type ProductQuery,
} from '../services/products';

export function registerProductsIpc(): void {
  handle('erp:products:list', 'products.view', (q: ProductQuery) => listProducts(getDb(), q));

  handle('erp:products:save', 'products.edit', (input: ProductInput) => {
    const me = session.require();
    return saveProduct(getDb(), input, me);
  });

  handle('erp:products:delete', 'products.edit', ({ id }: { id: number }) => {
    const me = session.require();
    deleteProduct(getDb(), Number(id), me);
    return true;
  });

  handle('erp:plants:list', 'products.view', (q: PlantQuery) => listPlants(getDb(), q));

  handle('erp:plants:save', 'products.edit', (input: PlantInput) => {
    const me = session.require();
    return savePlant(getDb(), input, me);
  });

  handle('erp:plants:delete', 'products.edit', ({ id }: { id: number }) => {
    const me = session.require();
    deletePlant(getDb(), Number(id), me);
    return true;
  });

  handle('erp:plants:batchCreate', 'products.edit', (input: BatchCreateInput) => {
    const me = session.require();
    return batchCreatePlants(getDb(), input, me);
  });

  handle('erp:plants:import', 'products.edit', ({ rows }: { rows: Record<string, any>[] }) => {
    const me = session.require();
    return importPlants(getDb(), rows ?? [], me);
  });

  handle('erp:plants:exportRows', 'products.view', (q: PlantQuery) => plantExportRows(getDb(), q));
}
