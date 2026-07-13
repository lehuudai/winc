import gzip
import os
import numpy as np
import orjson
import pandas as pd

SO_FILE = './data/0105-3105 SO.xlsx'
HH_FILE = './data/0105-3105_HH.xlsx'
OUTPUT_DIR = './data/cache'

# Khai báo sẵn đường dẫn file GZIP ngay tại đầu file để tránh lỗi "not defined"
OUTPUT_FILE_GZ = os.path.join(OUTPUT_DIR, 'master_data.json.gz')


def process_data():
  print(
      '🚀 Đang khởi động Data Engine (Phiên bản Ultimate BI - 15 Dimensions +'
      ' New KPIs)...'
  )

  # 1. Bổ sung các cột mới vào file SO
  cols_so = [
      'Calendar Year/Month',
      'Region',
      'Tên tỉnh',
      'Code',
      'Store',
      'Store by Model',
      'Article',
      'SKU',
      'MCH3 - Category',
      'MCH4 - SubCategory',
      'MCH5 - MC',
      'MCH6 - Ext. MC',
      'Group SKU',
      'Brand',
      'Brand 2',
      'Tên KH',
      'Mã KH',
      'Revenue',
      'Sales Quantity\n(KG)',
      'Sales Value',
      'Discount Value',
      'No. of\nOperation Day',
  ]

  # BỔ SUNG CỘT 'Revenue' CHO FILE HH
  cols_hh = [
      'Calendar Year/Month',
      'Region',
      'Tên tỉnh',
      'Code',
      'Store',
      'Store by Model',
      'Article',
      'SKU',
      'MCH4 - SubCategory',
      'MCH5 - MC',
      'MCH6 - Ext. MC',
      'Group SKU',
      'Brand',
      'Brand 2',
      'Tên KH',
      'Mã KH',
      'Shrinkage Quantity',
      'Shrinkage Value',
      'Revenue',
  ]

  try:
    # Sử dụng calamine engine siêu tốc
    df_so = pd.read_excel(SO_FILE, usecols=cols_so, engine='calamine')
    df_hh = pd.read_excel(HH_FILE, usecols=cols_hh, engine='calamine')
    print('✅ Đã nạp thành công 2 file Excel!')
  except Exception as e:
    print(f'❌ LỖI ĐỌC FILE: {e}')
    return

  # Đổi tên cột cho dễ thao tác, đổi Revenue (HH) thành Shrinkage_Revenue để không trùng
  df_so = df_so.rename(
      columns={
          'Sales Quantity\n(KG)': 'Sales_Qty_KG',
          'Sales Value': 'Sales_Value',
          'Discount Value': 'Discount_Value',
          'No. of\nOperation Day': 'Operation_Days',
      }
  )
  df_hh = df_hh.rename(columns={'Revenue': 'Shrinkage_Revenue'})

  print('🛠️ Đang chuẩn hóa và xây dựng Data Warehouse...')
  df_so['Code'] = df_so['Code'].astype(str).str.strip()
  df_hh['Code'] = df_hh['Code'].astype(str).str.strip()
  df_so['Article'] = df_so['Article'].astype(str).str.strip()
  df_hh['Article'] = df_hh['Article'].astype(str).str.strip()

  # --- TỪ ĐIỂN ---
  store_cols = [
      'Code',
      'Region',
      'Tên tỉnh',
      'Store',
      'Store by Model',
      'Tên KH',
      'Mã KH',
  ]
  store_so = df_so[store_cols].drop_duplicates('Code')
  store_hh = df_hh[store_cols].drop_duplicates('Code')
  df_stores = (
      pd.concat([store_so, store_hh]).drop_duplicates('Code').set_index('Code')
  )

  prod_cols_so = [
      'Article',
      'SKU',
      'MCH3 - Category',
      'MCH4 - SubCategory',
      'MCH5 - MC',
      'MCH6 - Ext. MC',
      'Group SKU',
      'Brand',
      'Brand 2',
  ]
  prod_cols_hh = [
      'Article',
      'SKU',
      'MCH4 - SubCategory',
      'MCH5 - MC',
      'MCH6 - Ext. MC',
      'Group SKU',
      'Brand',
      'Brand 2',
  ]
  prod_so = df_so[prod_cols_so].drop_duplicates('Article')
  prod_hh = df_hh[prod_cols_hh].drop_duplicates('Article')
  prod_hh['MCH3 - Category'] = 'Khác'
  df_products = (
      pd.concat([prod_so, prod_hh])
      .drop_duplicates('Article', keep='first')
      .set_index('Article')
  )

  # Convert numeric fields
  numeric_cols_so = [
      'Revenue',
      'Sales_Qty_KG',
      'Sales_Value',
      'Discount_Value',
      'Operation_Days',
  ]
  for col in numeric_cols_so:
    df_so[col] = pd.to_numeric(df_so[col], errors='coerce').fillna(0)

  df_hh['Shrinkage Value'] = (
      pd.to_numeric(df_hh['Shrinkage Value'], errors='coerce').fillna(0)
  )
  df_hh['Shrinkage_Revenue'] = (
      pd.to_numeric(df_hh['Shrinkage_Revenue'], errors='coerce').fillna(0)
  )

  # Hợp nhất
  keys = ['Calendar Year/Month', 'Code', 'Article']
  sales = df_so.groupby(keys, as_index=False).agg({
      'Revenue': 'sum',
      'Sales_Qty_KG': 'sum',
      'Sales_Value': 'sum',
      'Discount_Value': 'sum',
      'Operation_Days': 'max',
  })

  shrink = df_hh.groupby(keys, as_index=False)[
      ['Shrinkage Value', 'Shrinkage_Revenue']
  ].sum()

  print('🔗 Đang Map dữ liệu...')
  df_master = pd.merge(sales, shrink, on=keys, how='outer')

  # Fill NaN sau khi merge (bổ sung Shrinkage_Revenue)
  for col in [
      'Revenue',
      'Sales_Qty_KG',
      'Sales_Value',
      'Discount_Value',
      'Operation_Days',
      'Shrinkage Value',
      'Shrinkage_Revenue',
  ]:
    df_master[col] = df_master[col].fillna(0)

  # Nạp Từ điển vào Bảng Master
  df_master = df_master.join(df_stores, on='Code')
  df_master = df_master.join(df_products, on='Article')

  fill_cols = [
      'Calendar Year/Month',
      'Region',
      'Tên tỉnh',
      'Store',
      'Store by Model',
      'Tên KH',
      'Mã KH',
      'Article',
      'SKU',
      'MCH3 - Category',
      'MCH4 - SubCategory',
      'MCH5 - MC',
      'MCH6 - Ext. MC',
      'Group SKU',
      'Brand',
      'Brand 2',
  ]
  df_master[fill_cols] = df_master[fill_cols].fillna('Chưa phân loại')

  # Tính tỷ lệ hủy
  df_master['Shrinkage_Pct'] = np.where(
      df_master['Revenue'] > 0,
      (df_master['Shrinkage Value'] / df_master['Revenue']) * 100,
      np.where(df_master['Shrinkage Value'] > 0, 100.0, 0.0),
  )

  # Làm tròn chuẩn xác
  df_master['Shrinkage_Pct'] = df_master['Shrinkage_Pct'].round(2)
  df_master['Revenue'] = df_master['Revenue'].round(0)
  df_master['Sales_Qty_KG'] = df_master['Sales_Qty_KG'].round(2)
  df_master['Sales_Value'] = df_master['Sales_Value'].round(0)
  df_master['Discount_Value'] = df_master['Discount_Value'].round(0)
  df_master['Shrinkage Value'] = df_master['Shrinkage Value'].round(0)
  df_master['Shrinkage_Revenue'] = df_master['Shrinkage_Revenue'].round(0)

  os.makedirs(OUTPUT_DIR, exist_ok=True)
  summary = {
      'Total_Revenue': float(df_master['Revenue'].sum()),
      'Total_Sales_Qty_KG': float(df_master['Sales_Qty_KG'].sum()),
      'Total_Shrinkage_Value': float(df_master['Shrinkage Value'].sum()),
      'Overall_Shrinkage_Pct': (
          float(
              (df_master['Shrinkage Value'].sum() / df_master['Revenue'].sum() * 100)
          )
          if df_master['Revenue'].sum() > 0
          else 0
      ),
  }

  output_data = {
      'status': 'success',
      'data': {
          'summary': summary,
          'details': df_master.to_dict(orient='records'),
      },
  }

  # Đoạn lệnh ghi file đã được thụt lề chuẩn 4 dấu cách nằm TRONG hàm process_data()
  with gzip.open(OUTPUT_FILE_GZ, 'wb') as f:
    f.write(orjson.dumps(output_data))

  print(f'🎉 HOÀN TẤT! Đã build xong Data Model nén GZIP siêu tốc')


if __name__ == '__main__':
  process_data()