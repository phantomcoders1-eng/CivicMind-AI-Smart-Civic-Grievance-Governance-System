import pymysql

# Ensure Django 6 accepts PyMySQL as a drop-in MySQLdb driver
if getattr(pymysql, "version_info", (0,)) < (2, 2, 1):
    pymysql.version_info = (2, 2, 7, "final", 0)
pymysql.install_as_MySQLdb()
