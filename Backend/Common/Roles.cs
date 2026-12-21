namespace HRSYS.Common
{
    /// <summary>Single source of truth for the role names used by the API.</summary>
    public static class Roles
    {
        public const string Owner = "Owner";
        public const string Manager = "Manager";
        public const string User = "User";

        /// <summary>Roles that may administer data (use inside [Authorize(Roles = ...)]).</summary>
        public const string ManagerOrOwner = Owner + "," + Manager;

        /// <summary>Roles an administrator is allowed to assign through the API (Owner is never assignable).</summary>
        public static readonly string[] Assignable = { User, Manager };
    }
}
